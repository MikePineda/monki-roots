import { certainCountry } from '../event_country.ts'
import { countOne, rankedCounts } from '../ranked_counts.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { deceasedAncestors } from './deceased_ancestors.ts'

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
  const pairs = new Map<string, number>()
  let count = 0
  for (const row of deceasedAncestors(graph, viewerId)) {
    const { birth, death } = graph.persons[row]
    const bornIn = certainCountry(graph, birth)
    const diedIn = certainCountry(graph, death)
    if (bornIn === null || diedIn === null || bornIn === diedIn) continue
    count++
    countOne(pairs, `${bornIn} ${diedIn}`)
  }
  if (count === 0) return null
  const [[pair, times]] = rankedCounts(pairs)
  const [bornIn, diedIn] = pair.split(' ')
  return {
    kind: 'born_and_died_in_different_countries',
    count,
    mostFrequent: { bornIn, diedIn, count: times },
  }
}
