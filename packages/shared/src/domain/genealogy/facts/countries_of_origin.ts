import { certainCountry } from '../event_country.ts'
import { countOne, rankedCounts } from '../ranked_counts.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { deceasedAncestors } from './deceased_ancestors.ts'

const TOP = 3

export interface CountriesOfOriginFact {
  kind: 'countries_of_origin'
  /** Countries of today in which an ancestor was born, for certain. */
  countries: number
  /** Up to three, most ancestors first; among equals by country code. */
  top: { countryCode: string; ancestors: number }[]
}

export function countriesOfOrigin(
  graph: TreeGraph,
  viewerId: string
): CountriesOfOriginFact | null {
  const counts = new Map<string, number>()
  for (const row of deceasedAncestors(graph, viewerId)) {
    const country = certainCountry(graph, graph.persons[row].birth)
    if (country !== null) countOne(counts, country)
  }
  if (counts.size === 0) return null
  return {
    kind: 'countries_of_origin',
    countries: counts.size,
    top: rankedCounts(counts)
      .slice(0, TOP)
      .map(([countryCode, ancestors]) => ({ countryCode, ancestors })),
  }
}
