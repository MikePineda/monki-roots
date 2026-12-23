import type { TreeGraph } from '@monkiroots/shared'
import { TreeOperationError } from '#domain/tree_operation_error'

/** Far beyond the lines that people record; a phone has to walk every one. */
export const MAX_GENERATIONS = 1000

/** Refuses a tree with somebody who has more generations above them than that. */
export function refuseTooManyGenerations(graph: TreeGraph): void {
  const { topologicalOrder, fatherOf, motherOf } = graph
  /** Generations below each person, along the longest line down. */
  const below = new Int32Array(topologicalOrder.length)
  // Children come first, so a person is complete before their parents are reached.
  for (const person of topologicalOrder) {
    if (below[person] > MAX_GENERATIONS) {
      throw new TreeOperationError(
        'E_TREE_TOO_DEEP',
        'The tree has more than 1,000 generations in one line'
      )
    }
    for (const parent of [fatherOf[person], motherOf[person]]) {
      if (parent !== -1) below[parent] = Math.max(below[parent], below[person] + 1)
    }
  }
}
