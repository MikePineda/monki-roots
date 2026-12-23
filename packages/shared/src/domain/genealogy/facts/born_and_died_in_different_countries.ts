import { certainCountryOfPlace } from '../event_country.ts'
import { countOne, rankedCounts } from '../ranked_counts.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

export interface BornAndDiedInDifferentCountriesFact {
  kind: 'born_and_died_in_different_countries'
  /** Ancestors who did. Countries of today: a border may have moved instead of the person. */
  count: number
  mostFrequent: { bornIn: string; diedIn: string; count: number }
}

/** Only certain countries. Among equal pairs the first in alphabetical order. */
export function bornAndDiedInDifferentCountries(
  graph: TreeGraph,
  viewerId: string
): BornAndDiedInDifferentCountriesFact | null {
  /** By country of birth, then of death. */
  const pairs = new Map<string, Map<string, number>>()
  let count = 0
  const { deceased, birthPlaces, deathPlaces } = viewerAncestry(graph, viewerId)
  for (const row of deceased) {
    const bornIn = certainCountryOfPlace(birthPlaces[row])
    const diedIn = certainCountryOfPlace(deathPlaces[row])
    if (bornIn === null || diedIn === null || bornIn === diedIn) continue
    count++
    let deaths = pairs.get(bornIn)
    if (deaths === undefined) pairs.set(bornIn, (deaths = new Map<string, number>()))
    countOne(deaths, diedIn)
  }
  if (count === 0) return null
  const counts = new Map<string, number>()
  for (const [bornIn, deaths] of pairs) {
    for (const [diedIn, times] of deaths) counts.set(`${bornIn} ${diedIn}`, times)
  }
  const [[pair, times]] = rankedCounts(counts)
  const [bornIn, diedIn] = pair.split(' ')
  return {
    kind: 'born_and_died_in_different_countries',
    count,
    mostFrequent: { bornIn, diedIn, count: times },
  }
}
