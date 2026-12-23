import type { TreeGraph } from '../tree_graph.ts'
import { firstInOrder } from './first_in_order.ts'
import { compareDocumented, compareParentAndChild, parentAges } from './parent_ages.ts'
import type { ParentAge } from './parent_ages.ts'

export interface OldestParentFact extends ParentAge {
  kind: 'oldest_parent'
}

/** The ancestor who had a child at the highest age, documented pairs first; among equals the smallest ids. */
export function oldestParent(graph: TreeGraph, viewerId: string): OldestParentFact | null {
  const oldest = firstInOrder(
    parentAges(graph, viewerId),
    (a, b) => compareDocumented(a, b) || b.age - a.age || compareParentAndChild(a, b)
  )
  return oldest && { kind: 'oldest_parent', ...oldest }
}
