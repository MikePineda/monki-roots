import type { TreeGraph } from '../tree_graph.ts'
import { firstInOrder } from './first_in_order.ts'
import { compareParentAndChild, parentAges } from './parent_ages.ts'
import type { ParentAge } from './parent_ages.ts'

export interface YoungestParentFact extends ParentAge {
  kind: 'youngest_parent'
}

/** The ancestor who had a child at the lowest age; among equals the smallest ids. */
export function youngestParent(graph: TreeGraph, viewerId: string): YoungestParentFact | null {
  const youngest = firstInOrder(
    parentAges(graph, viewerId),
    (a, b) => a.age - b.age || compareParentAndChild(a, b)
  )
  return youngest && { kind: 'youngest_parent', ...youngest }
}
