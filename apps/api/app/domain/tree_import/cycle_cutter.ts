import { bestKnownYear } from '@monkiroots/shared'
import type { CycleWarning, ParentLink, TreeData } from '@monkiroots/shared'
import { tooManyCycles } from '#domain/tree_import/cycle_limit'
import { isWorse, WorstLinkOnPath } from '#domain/tree_import/worst_link_on_path'

/** As many as the genealogy core keeps. */
const MAX_SAMPLE_IDS = 8

const NOT_VISITED = -2
const FINISHED = -1

/**
 * One round of cuts among the followed links: the same ones that `buildTreeGraph`
 * makes, ordered by child and parent. A spec compares both.
 *
 * The core reads a cycle whole to choose the link that goes, so thousands of
 * nested cycles take the square of their number. Here the climb keeps the worst
 * link of its path at hand. Throws `E_TOO_MANY_CYCLES` at the cut after `maxCuts`.
 */
export function cutCyclesOnce(
  followed: readonly ParentLink[],
  { persons, rootPersonId }: Pick<TreeData, 'persons' | 'rootPersonId'>,
  maxCuts: number
): CycleWarning[] {
  const ids = [...new Set(followed.flatMap(({ childId, parentId }) => [childId, parentId]))].sort(
    compareIds
  )
  const nodeOf = new Map(ids.map((id, node) => [id, node]))
  const yearById = new Map(persons.map((person) => [person.id, bestKnownYear(person)]))
  const years = ids.map((id) => yearById.get(id) ?? null)
  const linksUp = linksByChild(followed, nodeOf)

  const isCut = new Set<ParentLink>()
  const nextLink = new Int32Array(ids.length)
  /** Place on the path, or `NOT_VISITED` or `FINISHED`. */
  const position = new Int32Array(ids.length).fill(NOT_VISITED)
  const path: number[] = []
  const impossible = new WorstLinkOnPath()
  const warnings: CycleWarning[] = []

  const enter = (node: number) => {
    position[node] = path.push(node) - 1
    nextLink[node] = 0
  }
  const leave = (as: typeof NOT_VISITED | typeof FINISHED) => {
    position[path.pop()!] = as
    // The link that led here goes too.
    impossible.shortenTo(path.length - 1)
  }
  /** The link that the path takes upwards from `node`. */
  const linkTaken = (node: number) => linksUp[node][nextLink[node] - 1]
  /** `null` unless both years are known and the parent is not older than the child. */
  const impossibleLink = (child: number, parent: number) => {
    const [childYear, parentYear] = [years[child], years[parent]]
    if (childYear === null || parentYear === null || parentYear < childYear) return null
    return { position: position[child], child, gap: parentYear - childYear }
  }

  /** The cycle is the path from `start` to its end, closed by the link just taken. */
  const cutCycleFrom = (start: number) => {
    if (warnings.length === maxCuts) throw tooManyCycles()
    const cycleLength = path.length - start
    const closing = impossibleLink(path[path.length - 1], path[start])
    const inside = impossible.worstFrom(start)
    const worst = closing && (inside === null || isWorse(closing, inside)) ? closing : inside
    const last = worst?.position ?? path.length - 1
    const cutLink = linkTaken(path[last])
    isCut.add(cutLink)
    warnings.push({
      kind: 'cycle_cut',
      reason: worst === null ? 'back_edge' : 'impossible_dates',
      cycleLength,
      sampleIds: Array.from(
        { length: Math.min(cycleLength, MAX_SAMPLE_IDS) },
        (_, step) => ids[path[start + ((last - start + step) % cycleLength)]]
      ),
      cutLink,
    })
    // Whoever was reached through the cut link may still be reached another way.
    while (path.length - 1 > last) leave(NOT_VISITED)
  }

  const climbFrom = (first: number) => {
    if (position[first] !== NOT_VISITED) return
    enter(first)
    while (path.length > 0) {
      const node = path[path.length - 1]
      if (nextLink[node] === linksUp[node].length) {
        leave(FINISHED)
        continue
      }
      const link = linksUp[node][nextLink[node]++]
      const parent = nodeOf.get(link.parentId)!
      if (isCut.has(link) || position[parent] === FINISHED) continue
      if (position[parent] === NOT_VISITED) {
        const doubtful = impossibleLink(node, parent)
        if (doubtful !== null) impossible.push(doubtful)
        enter(parent)
      } else cutCycleFrom(position[parent])
    }
  }

  const root = nodeOf.get(rootPersonId)
  if (root !== undefined) climbFrom(root)
  for (const node of ids.keys()) climbFrom(node)

  return warnings.sort(
    (a, b) =>
      compareIds(a.cutLink.childId, b.cutLink.childId) ||
      compareIds(a.cutLink.parentId, b.cutLink.parentId)
  )
}

const ROLE_ORDER = { father: 0, mother: 1, unknown: 2 }

/** The links of each child: father, mother, unknown role, then by the id of the parent. */
function linksByChild(
  followed: readonly ParentLink[],
  nodeOf: ReadonlyMap<string, number>
): ParentLink[][] {
  const linksUp = Array.from(nodeOf, (): ParentLink[] => [])
  for (const link of followed) linksUp[nodeOf.get(link.childId)!].push(link)
  for (const links of linksUp) {
    links.sort(
      (a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || compareIds(a.parentId, b.parentId)
    )
  }
  return linksUp
}

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}
