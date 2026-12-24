import { NO_PERSON, personIndex } from '../genealogy/tree_graph.ts'
import type { TreeGraph } from '../genealogy/tree_graph.ts'

export interface CommonAncestor {
  /** By graph position. */
  row: number
  /** Fewest generations up from each of the two; 0 when it is one of them. */
  fromFirst: number
  fromSecond: number
}

/**
 * Those both descend from, without the ancestors of another one of them: a
 * couple for two siblings, and the person themselves for one of their
 * descendants. The nearest first.
 */
export function nearestCommonAncestors(
  graph: TreeGraph,
  firstId: string,
  secondId: string
): CommonAncestor[] {
  const fromFirst = generationsUp(graph, personIndex(graph, firstId))
  const fromSecond = generationsUp(graph, personIndex(graph, secondId))
  const { offsets, values } = graph.childrenOf
  const isCommon = (row: number) => fromFirst.has(row) && fromSecond.has(row)
  const nearest: CommonAncestor[] = []
  for (const [row, up] of fromFirst) {
    if (!isCommon(row)) continue
    if (values.subarray(offsets[row], offsets[row + 1]).some(isCommon)) continue
    nearest.push({ row, fromFirst: up, fromSecond: fromSecond.get(row)! })
  }
  return nearest.sort(
    (a, b) => a.fromFirst + a.fromSecond - (b.fromFirst + b.fromSecond) || a.row - b.row
  )
}

function generationsUp({ fatherOf, motherOf }: TreeGraph, from: number): Map<number, number> {
  const generations = new Map([[from, 0]])
  for (const [person, generation] of generations) {
    for (const parent of [fatherOf[person], motherOf[person]]) {
      if (parent !== NO_PERSON && !generations.has(parent)) generations.set(parent, generation + 1)
    }
  }
  return generations
}
