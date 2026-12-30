import type { TreeGraph } from '../tree_graph.ts'
import { FoldedTally } from './folded_tally.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

export interface TitledAncestorsFact {
  kind: 'titled_ancestors'
  /** Ancestors with a title of nobility. */
  count: number
  /** The title most of them share; `null` when no two do. */
  mostFrequent: { title: string; count: number } | null
}

/** Case and accents do not matter; among equal titles the first in alphabetical order. */
export function titledAncestors(graph: TreeGraph, viewerId: string): TitledAncestorsFact | null {
  const tally = new FoldedTally()
  const { titled } = viewerAncestry(graph, viewerId)
  if (titled.length === 0) return null
  for (const row of titled) tally.add(graph.persons[row].titles!)
  const most = tally.mostShared()
  return {
    kind: 'titled_ancestors',
    count: titled.length,
    mostFrequent: most && { title: most.text, count: most.count },
  }
}
