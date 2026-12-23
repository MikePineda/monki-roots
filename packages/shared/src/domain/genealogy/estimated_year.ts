import { bestKnownYear } from './known_year.ts'
import { yearsBefore } from './lifespan.ts'
import { NO_PERSON, personIndex } from './tree_graph.ts'
import type { TreeGraph } from './tree_graph.ts'

/** Years assumed between a parent and their earliest child when the parent has no date. */
export const DEFAULT_GENERATION_YEARS = 30

export interface EstimatedYear {
  year: number
  /** True when it comes from the descendants: show it as "c. 1650". */
  isEstimate: boolean
}

/** Estimated years by graph position; `null` when no descendant has a year either. */
export function estimatedYearArray(
  graph: TreeGraph,
  generationYears: number = DEFAULT_GENERATION_YEARS
): (number | null)[] {
  const { persons, topologicalOrder, fatherOf, motherOf } = graph
  const years = persons.map(bestKnownYear)
  const isKnown = years.map((year) => year !== null)
  // Children first: when a person's turn comes, all their children have passed theirs on.
  for (const person of topologicalOrder) {
    const year = years[person]
    if (year === null) continue
    const estimate = yearsBefore(year, generationYears)
    for (const parent of [fatherOf[person], motherOf[person]]) {
      if (parent === NO_PERSON || isKnown[parent]) continue
      const earlier = years[parent]
      if (earlier === null || estimate < earlier) years[parent] = estimate
    }
  }
  return years
}

/**
 * The best known year of a person, else the earliest estimated year among
 * their children minus one generation, else `null`. For a whole view use
 * `estimatedYears`.
 */
export function estimatedYear(
  graph: TreeGraph,
  personId: string,
  generationYears: number = DEFAULT_GENERATION_YEARS
): EstimatedYear | null {
  const index = personIndex(graph, personId)
  return withFlag(graph, index, estimatedYearArray(graph, generationYears)[index])
}

/** Every person who has a year or an estimate, by person id. */
export function estimatedYears(
  graph: TreeGraph,
  generationYears: number = DEFAULT_GENERATION_YEARS
): ReadonlyMap<string, EstimatedYear> {
  const byId = new Map<string, EstimatedYear>()
  for (const [index, year] of estimatedYearArray(graph, generationYears).entries()) {
    const estimated = withFlag(graph, index, year)
    if (estimated !== null) byId.set(graph.persons[index].id, estimated)
  }
  return byId
}

function withFlag(graph: TreeGraph, index: number, year: number | null): EstimatedYear | null {
  if (year === null) return null
  return { year, isEstimate: bestKnownYear(graph.persons[index]) === null }
}
