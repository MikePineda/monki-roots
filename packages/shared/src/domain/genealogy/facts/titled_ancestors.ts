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
  let count = 0
  const { deceased } = viewerAncestry(graph, viewerId)
  for (const row of deceased) {
    const titles = graph.persons[row].titles ?? []
    if (titles.length === 0) continue
    count++
    tally.add(titles)
  }
  if (count === 0) return null
  const most = tally.mostShared()
  return {
    kind: 'titled_ancestors',
    count,
    mostFrequent: most && { title: most.text, count: most.count },
  }
}
