import { bestKnownYear } from './known_year.ts'
import type { ParentLink, Person } from './tree_graph.ts'

/** Why that link of a cycle was the one to go. */
export type CycleCutReason =
  /** The search came back through it to a person it was still climbing from. */
  | 'back_edge'
  /** Its parent is not older than its child. */
  | 'impossible_dates'

/** A parent link that was cut because it made somebody their own ancestor. */
export interface CycleWarning {
  kind: 'cycle_cut'
  reason: CycleCutReason
  /** The cycle: the child of the cut link first, then each parent up to the one that closes it. */
  cycle: string[]
  cutLink: ParentLink
}

export interface CycleCutResult {
  /** The links that remain, in their original order. The preferred ones form no cycle. */
  links: ParentLink[]
  /** One warning per cut link, ordered by child id and parent id. */
  warnings: CycleWarning[]
}

export interface CycleCutOptions {
  /** Where the search starts. Without it, at the smallest id. */
  rootId?: string
  /** Their years tell which link of a cycle is impossible. */
  persons?: readonly Person[]
}

/** Links between persons numbered in id order, so comparing numbers compares ids. */
interface LinkNetwork {
  ids: string[]
  offsets: Int32Array
  /** Preferred link rows of each child: father, mother, unknown role, then by parent id. */
  rows: Int32Array
  parentOfRow: Int32Array
}

const NOT_VISITED = -2
const FINISHED = -1

/**
 * Cuts preferred links until nobody is their own ancestor. The result does not
 * depend on the order of the links.
 *
 * A depth-first climb finds a cycle when a link leads back to a person on the
 * current path. If years prove a link of that cycle impossible, the most
 * impossible one goes and the climb resumes below it; otherwise the link that
 * closed the cycle goes. Finished persons only lead to finished persons, so
 * they never need a second look.
 */
export function cutCycles(
  links: readonly ParentLink[],
  options: CycleCutOptions = {}
): CycleCutResult {
  const network = linkNetwork(links)
  const { ids, offsets, rows, parentOfRow } = network
  const years = yearsOf(ids, options.persons ?? [])
  const isCut = new Uint8Array(links.length)
  const nextRow = offsets.slice(0, ids.length)
  /** Position on the current path, or `NOT_VISITED` or `FINISHED`. */
  const position = new Int32Array(ids.length).fill(NOT_VISITED)
  const path: number[] = []
  const warnings: CycleWarning[] = []

  const enter = (node: number) => {
    position[node] = path.push(node) - 1
    nextRow[node] = offsets[node]
  }
  /** The link that the path takes upwards from `node`. */
  const rowTaken = (node: number) => rows[nextRow[node] - 1]

  const cutOneOf = (cycle: readonly number[]) => {
    let at = cycle.length - 1
    let worst: number | null = null
    for (const [index, child] of cycle.entries()) {
      const gap = yearsParentIsYounger(years, child, cycle[(index + 1) % cycle.length])
      if (gap === null || gap < 0) continue
      if (worst === null || gap > worst || (gap === worst && child < cycle[at])) {
        worst = gap
        at = index
      }
    }
    const row = rowTaken(cycle[at])
    isCut[row] = 1
    warnings.push({
      kind: 'cycle_cut',
      reason: worst === null ? 'back_edge' : 'impossible_dates',
      cycle: [...cycle.slice(at), ...cycle.slice(0, at)].map((node) => ids[node]),
      cutLink: links[row],
    })
    // Whoever was reached through the cut link may still be reached another way.
    const last = position[cycle[at]]
    while (path.length - 1 > last) position[path.pop()!] = NOT_VISITED
  }

  const climbFrom = (start: number) => {
    if (position[start] !== NOT_VISITED) return
    enter(start)
    while (path.length > 0) {
      const node = path[path.length - 1]
      if (nextRow[node] === offsets[node + 1]) {
        position[node] = FINISHED
        path.pop()
        continue
      }
      const row = rows[nextRow[node]++]
      const parent = parentOfRow[row]
      if (isCut[row] === 1 || position[parent] === FINISHED) continue
      if (position[parent] === NOT_VISITED) enter(parent)
      else cutOneOf(path.slice(position[parent]))
    }
  }

  const root = options.rootId === undefined ? -1 : ids.indexOf(options.rootId)
  if (root !== -1) climbFrom(root)
  for (const node of ids.keys()) climbFrom(node)

  warnings.sort(
    (a, b) =>
      compareIds(a.cutLink.childId, b.cutLink.childId) ||
      compareIds(a.cutLink.parentId, b.cutLink.parentId)
  )
  return { links: links.filter((_, row) => isCut[row] === 0), warnings }
}

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

/** 0 or more when the parent cannot be the parent; `null` when a year is unknown. */
function yearsParentIsYounger(
  years: readonly (number | null)[],
  child: number,
  parent: number
): number | null {
  const childYear = years[child]
  const parentYear = years[parent]
  return childYear === null || parentYear === null ? null : parentYear - childYear
}

function yearsOf(ids: readonly string[], persons: readonly Person[]): (number | null)[] {
  const yearById = new Map(persons.map((person) => [person.id, bestKnownYear(person)]))
  return ids.map((id) => yearById.get(id) ?? null)
}

function linkNetwork(links: readonly ParentLink[]): LinkNetwork {
  const unique = new Set<string>()
  for (const { childId, parentId } of links) unique.add(childId).add(parentId)
  const ids = [...unique].sort(compareIds)
  const numberOf = new Map(ids.map((id, node) => [id, node]))
  const parentOfRow = Int32Array.from(links, ({ parentId }) => numberOf.get(parentId)!)
  const childOfRow = Int32Array.from(links, ({ childId }) => numberOf.get(childId)!)
  const roleOfRow = Uint8Array.from(links, ({ role }) =>
    role === 'father' ? 0 : role === 'mother' ? 1 : 2
  )
  const preferred = [...links.keys()].filter((row) => links[row].preferred)
  const rows = Int32Array.from(preferred).sort(
    (a, b) =>
      childOfRow[a] - childOfRow[b] ||
      roleOfRow[a] - roleOfRow[b] ||
      parentOfRow[a] - parentOfRow[b] ||
      compareIds(links[a].lineage, links[b].lineage)
  )
  const offsets = new Int32Array(ids.length + 1)
  for (const row of rows) offsets[childOfRow[row] + 1]++
  for (const node of ids.keys()) offsets[node + 1] += offsets[node]
  return { ids, offsets, rows, parentOfRow }
}
