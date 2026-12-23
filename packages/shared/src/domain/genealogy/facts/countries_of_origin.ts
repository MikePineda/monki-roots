import { certainCountryOfPlace } from '../event_country.ts'
import { countOne, rankedCounts } from '../ranked_counts.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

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
  const { deceased, birthPlaces } = viewerAncestry(graph, viewerId)
  for (const row of deceased) {
    const country = certainCountryOfPlace(birthPlaces[row])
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
