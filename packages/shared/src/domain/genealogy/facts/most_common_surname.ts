import type { TreeGraph } from '../tree_graph.ts'
import { FoldedTally } from './folded_tally.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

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
  for (const row of viewerAncestry(graph, viewerId).deceased) {
    tally.addOnly(graph.persons[row].surname)
  }
  const most = tally.mostShared()
  return most && { kind: 'most_common_surname', surname: most.text, count: most.count }
}
