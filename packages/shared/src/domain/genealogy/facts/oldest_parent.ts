import type { TreeGraph } from '../tree_graph.ts'
import { recordParentAge } from './parent_ages.ts'
import type { ParentAge } from './parent_ages.ts'

export interface OldestParentFact extends Omit<ParentAge, 'documented'> {
  kind: 'oldest_parent'
  /** Whether both of them have a source. Always set; optional so that older builders of this fact still compile. */
  documented?: boolean
}

/** The ancestor who had a child at the highest age, documented pairs first; among equals the smallest ids. */
export function oldestParent(graph: TreeGraph, viewerId: string): OldestParentFact | null {
  const oldest = recordParentAge(graph, viewerId, 'highest')
  return oldest && { kind: 'oldest_parent', ...oldest }
}
