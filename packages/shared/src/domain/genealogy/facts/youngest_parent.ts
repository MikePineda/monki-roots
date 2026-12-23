import type { TreeGraph } from '../tree_graph.ts'
import { firstInOrder } from './first_in_order.ts'
import { compareDocumented, compareParentAndChild, parentAges } from './parent_ages.ts'
import type { ParentAge } from './parent_ages.ts'

export interface YoungestParentFact extends Omit<ParentAge, 'documented'> {
  kind: 'youngest_parent'
  /** Whether both of them have a source. Always set; optional so that older builders of this fact still compile. */
  documented?: boolean
}

/** The ancestor who had a child at the lowest age, documented pairs first; among equals the smallest ids. */
export function youngestParent(graph: TreeGraph, viewerId: string): YoungestParentFact | null {
  const youngest = firstInOrder(
    parentAges(graph, viewerId),
    (a, b) => compareDocumented(a, b) || a.age - b.age || compareParentAndChild(a, b)
  )
  return youngest && { kind: 'youngest_parent', ...youngest }
}
