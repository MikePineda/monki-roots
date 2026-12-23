import type { TreeGraph } from '../tree_graph.ts'
import { firstInOrder } from './first_in_order.ts'
import { compareDocumented, compareParentAndChild, parentAges } from './parent_ages.ts'
import type { ParentAge } from './parent_ages.ts'

export interface OldestParentFact extends Omit<ParentAge, 'documented'> {
  kind: 'oldest_parent'
  /** Whether both of them have a source. Always set; optional so that older builders of this fact still compile. */
  documented?: boolean
}

/** The ancestor who had a child at the highest age, documented pairs first; among equals the smallest ids. */
export function oldestParent(graph: TreeGraph, viewerId: string): OldestParentFact | null {
  const oldest = firstInOrder(
    parentAges(graph, viewerId),
    (a, b) => compareDocumented(a, b) || b.age - a.age || compareParentAndChild(a, b)
  )
  return oldest && { kind: 'oldest_parent', ...oldest }
}
