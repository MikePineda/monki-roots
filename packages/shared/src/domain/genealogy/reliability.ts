import { DEFAULT_GENERATION_YEARS, estimatedYearArray } from './estimated_year.ts'
import type { TreeGraph } from './tree_graph.ts'

/**
 * How far a person can be trusted: `documented` has sources, `unsourced` has
 * none (or nobody counted them), `legendary` is too old to prove.
 */
export type Reliability = 'documented' | 'unsourced' | 'legendary'

/** Persons whose known or estimated year is before this one are legendary. */
export const DEFAULT_LEGEND_CUTOFF_YEAR = 1500

/** Reliability by graph position. */
export function reliabilityArray(
  graph: TreeGraph,
  cutoffYear: number = DEFAULT_LEGEND_CUTOFF_YEAR,
  generationYears: number = DEFAULT_GENERATION_YEARS
): Reliability[] {
  const years = estimatedYearArray(graph, generationYears)
  return graph.persons.map(({ living, sourceCount }, index) => {
    const year = years[index]
    if (!living && year !== null && year < cutoffYear) return 'legendary'
    return (sourceCount ?? 0) > 0 ? 'documented' : 'unsourced'
  })
}

/**
 * Reliability of every person in the tree, by person id. An undated person
 * counts with their estimated year; without one, and while living, nobody is
 * legendary.
 */
export function classifyReliability(
  graph: TreeGraph,
  cutoffYear: number = DEFAULT_LEGEND_CUTOFF_YEAR,
  generationYears: number = DEFAULT_GENERATION_YEARS
): ReadonlyMap<string, Reliability> {
  const byIndex = reliabilityArray(graph, cutoffYear, generationYears)
  return new Map(graph.persons.map((person, index) => [person.id, byIndex[index]]))
}
