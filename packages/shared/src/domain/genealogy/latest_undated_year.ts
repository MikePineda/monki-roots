import { latestYear } from './latest_year.ts'
import { LONGEST_ASSUMED_LIFE, yearsAfter, yearsBefore, YOUNGEST_PARENT_AGE } from './lifespan.ts'
import { NO_PERSON } from './tree_graph.ts'
import type { LifeEvent, TreeGraph } from './tree_graph.ts'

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
function latestBirthYears({ persons, topologicalOrder, fatherOf, motherOf }: TreeGraph) {
  const years = new Int32Array(persons.length).fill(NO_YEAR)
  // Children first: when the turn of a person comes, all their children have passed theirs on.
  for (const row of topologicalOrder) {
    const { birth, death } = persons[row]
    const born = birth && latestYear(birth)
    if (born !== null) years[row] = born
    else if (death !== null) years[row] = Math.min(years[row], latestYear(death) ?? NO_YEAR)
    if (years[row] === NO_YEAR) continue
    const ofParents = yearsBefore(years[row], YOUNGEST_PARENT_AGE)
    for (const parent of [fatherOf[row], motherOf[row]]) {
      if (parent !== NO_PERSON) years[parent] = Math.min(years[parent], ofParents)
    }
  }
  return years
}

function isUndatedWithPlace(event: LifeEvent | null): event is LifeEvent {
  return event !== null && event.year === null && event.placeId !== null
}
