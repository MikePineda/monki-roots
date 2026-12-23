import { ancestorsInOrder } from '../ancestor_order.ts'
import { personIndex } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'

/** Graph positions of the viewer's ancestors who are not living, children before their parents. */
export function deceasedAncestors(graph: TreeGraph, viewerId: string): Int32Array {
  const viewer = personIndex(graph, viewerId)
  return ancestorsInOrder(graph, viewer).filter(
    (row) => row !== viewer && !graph.persons[row].living
  )
}
