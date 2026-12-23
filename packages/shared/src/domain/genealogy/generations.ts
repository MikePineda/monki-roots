import { ancestorsInOrder } from './ancestor_order.ts'
import { NO_PERSON, personIndex } from './tree_graph.ts'
import type { TreeGraph } from './tree_graph.ts'

/** Shortest and longest distance from the root, in generations. */
export interface GenerationSpan {
  min: number
  max: number
}

/** The same spans by graph position; -1 for persons who are not ancestors of the root. */
export interface GenerationArrays {
  /** Root and ancestors, children first. */
  readonly ancestors: Int32Array
  readonly min: Int32Array
  readonly max: Int32Array
}

export function generationArrays(graph: TreeGraph, root: number): GenerationArrays {
  const ancestors = ancestorsInOrder(graph, root)
  const min = new Int32Array(graph.persons.length).fill(-1)
  const max = new Int32Array(graph.persons.length).fill(-1)
  min[root] = max[root] = 0
  for (const person of ancestors) {
    for (const parent of [graph.fatherOf[person], graph.motherOf[person]]) {
      if (parent === NO_PERSON) continue
      if (min[parent] === -1 || min[person] + 1 < min[parent]) min[parent] = min[person] + 1
      if (max[person] + 1 > max[parent]) max[parent] = max[person] + 1
    }
  }
  return { ancestors, min, max }
}

/** Generation span of the root (0 to 0) and of every ancestor, by person id. */
export function ancestorGenerations(
  graph: TreeGraph,
  rootId: string
): ReadonlyMap<string, GenerationSpan> {
  const { ancestors, min, max } = generationArrays(graph, personIndex(graph, rootId))
  const spans = new Map<string, GenerationSpan>()
  for (const person of ancestors) {
    spans.set(graph.persons[person].id, { min: min[person], max: max[person] })
  }
  return spans
}
