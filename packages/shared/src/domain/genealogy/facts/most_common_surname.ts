import type { TreeGraph } from '../tree_graph.ts'
import { deceasedAncestors } from './deceased_ancestors.ts'
import { FoldedTally } from './folded_tally.ts'

export interface MostCommonSurnameFact {
  kind: 'most_common_surname'
  surname: string
  /** Ancestors with it, two at least. */
  count: number
}

/** Case and accents do not matter; among equals the first in alphabetical order. */
export function mostCommonSurname(
  graph: TreeGraph,
  viewerId: string
): MostCommonSurnameFact | null {
  const tally = new FoldedTally()
  for (const row of deceasedAncestors(graph, viewerId)) tally.add([graph.persons[row].surname])
  const most = tally.mostShared()
  return most && { kind: 'most_common_surname', surname: most.text, count: most.count }
}
