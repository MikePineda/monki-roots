import type { TreeGraph } from '../tree_graph.ts'
import { deceasedAncestors } from './deceased_ancestors.ts'
import { FoldedTally } from './folded_tally.ts'

export interface MostCommonOccupationFact {
  kind: 'most_common_occupation'
  occupation: string
  /** Ancestors who had it, two at least. */
  count: number
}

/** Case and accents do not matter; among equals the first in alphabetical order. */
export function mostCommonOccupation(
  graph: TreeGraph,
  viewerId: string
): MostCommonOccupationFact | null {
  const tally = new FoldedTally()
  for (const row of deceasedAncestors(graph, viewerId)) {
    tally.add(graph.persons[row].occupations ?? [])
  }
  const most = tally.mostShared()
  return most && { kind: 'most_common_occupation', occupation: most.text, count: most.count }
}
