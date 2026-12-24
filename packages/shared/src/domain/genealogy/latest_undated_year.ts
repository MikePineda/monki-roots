import { latestYear } from './latest_year.ts'
import { LONGEST_ASSUMED_LIFE, yearsAfter, yearsBefore } from './lifespan.ts'
import type { LifeEvent, TreeGraph } from './tree_graph.ts'

/**
 * The youngest age at which somebody is taken for a parent. Lower than the one the facts
 * believe (`parent_age_pairs.ts`): this one takes a place away, so in doubt it keeps it.
 */
export const EARLIEST_PARENTHOOD = 12

/** Later than any year, so that the smallest of several needs no exception. */
const NO_YEAR = 0x7fffffff

const known = new WeakMap<TreeGraph, ReadonlyMap<LifeEvent, number>>()

/**
 * The last year in which a birth or a death without a date may have happened, as told by
 * the family: a person is born before their children and before their own death, and dies
 * within the longest assumed life. `null` when nobody below has a year, and for an event
 * that is not a birth or a death of this graph with a place. Worked out once for each
 * graph, which never changes.
 */
export function latestUndatedYear(graph: TreeGraph, event: LifeEvent): number | null {
  let years = known.get(graph)
  if (years === undefined) known.set(graph, (years = readUndatedYears(graph)))
  return years.get(event) ?? null
}

function readUndatedYears(graph: TreeGraph): ReadonlyMap<LifeEvent, number> {
  const births = latestBirthYears(graph)
  const years = new Map<LifeEvent, number>()
  for (const [row, { birth, death }] of graph.persons.entries()) {
    const year = births[row]
    if (year === NO_YEAR) continue
    if (isUndatedWithPlace(birth)) years.set(birth, year)
    if (isUndatedWithPlace(death)) years.set(death, yearsAfter(year, LONGEST_ASSUMED_LIFE))
  }
  return years
}

/** By graph position. Whoever has a year of birth keeps it, whatever their children say. */
function latestBirthYears(graph: TreeGraph): Int32Array {
  const { persons } = graph
  const { offsets, parents } = boundingParents(graph)
  const years = new Int32Array(persons.length).fill(NO_YEAR)
  for (const row of childrenBeforeParents(graph, { offsets, parents })) {
    const { birth, death } = persons[row]
    const born = birth && latestYear(birth)
    if (born !== null) years[row] = born
    else if (death !== null) years[row] = Math.min(years[row], latestYear(death) ?? NO_YEAR)
    if (years[row] === NO_YEAR) continue
    const ofParents = yearsBefore(years[row], EARLIEST_PARENTHOOD)
    for (let at = offsets[row]; at < offsets[row + 1]; at++) {
      years[parents[at]] = Math.min(years[parents[at]], ofParents)
    }
  }
  return years
}

/** The parents of `child` are `parents[offsets[child]]` up to `offsets[child + 1]`. */
interface BoundingParents {
  offsets: Int32Array
  parents: Int32Array
}

/**
 * The parents who were born before the child, followed by ancestry or not: an alternate
 * parent was as well, whoever of them is the right one. An adoptive or a step-parent can
 * be younger than the child. A link that was cut contradicts the others.
 */
function boundingParents({ tree, indexById, cycleWarnings }: TreeGraph): BoundingParents {
  const cut = new Set(cycleWarnings.map(({ cutLink }) => cutLink))
  const children: number[] = []
  const parentsOfLinks: number[] = []
  const offsets = new Int32Array(tree.persons.length + 1)
  for (const link of tree.parentLinks) {
    if (link.lineage === 'adoptive' || link.lineage === 'step' || cut.has(link)) continue
    const child = indexById.get(link.childId)
    const parent = indexById.get(link.parentId)
    if (child === undefined || parent === undefined || child === parent) continue
    children.push(child)
    parentsOfLinks.push(parent)
    offsets[child + 1]++
  }
  for (let child = 0; child < tree.persons.length; child++) offsets[child + 1] += offsets[child]
  const next = offsets.slice()
  const parents = new Int32Array(children.length)
  for (const [at, child] of children.entries()) parents[next[child]++] = parentsOfLinks[at]
  return { offsets, parents }
}

/**
 * Everybody once, after all their children. Only the links that ancestry follows are known
 * to have no cycle. When the others close one, the next person of `topologicalOrder` goes
 * first: the children that ancestry gives them have all had their turn, so what is left out
 * is never one of its links.
 */
function* childrenBeforeParents(
  { topologicalOrder }: TreeGraph,
  { offsets, parents }: BoundingParents
): Generator<number> {
  const waitingFor = new Int32Array(topologicalOrder.length)
  for (const parent of parents) waitingFor[parent]++
  const isDone = new Uint8Array(topologicalOrder.length)
  const ready: number[] = []
  for (const row of topologicalOrder) if (waitingFor[row] === 0) ready.push(row)
  for (const next of topologicalOrder) {
    if (isDone[next] === 0 && ready.length === 0) ready.push(next)
    while (ready.length > 0) {
      const row = ready.pop()!
      if (isDone[row] === 1) continue
      isDone[row] = 1
      yield row
      for (let at = offsets[row]; at < offsets[row + 1]; at++) {
        if (--waitingFor[parents[at]] === 0) ready.push(parents[at])
      }
    }
  }
}

function isUndatedWithPlace(event: LifeEvent | null): event is LifeEvent {
  return event !== null && event.year === null && event.placeId !== null
}
