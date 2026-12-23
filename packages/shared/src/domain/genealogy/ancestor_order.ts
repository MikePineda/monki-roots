import { NO_PERSON } from './tree_graph.ts'
import type { TreeGraph } from './tree_graph.ts'

/**
 * The person at `start` and all their ancestors as graph positions, children
 * always before their parents. One pass over it solves any "from the root up"
 * calculation without walking paths. With `allowed`, the climb stops before
 * anybody whose entry is 0.
 */
export function ancestorsInOrder(
  graph: TreeGraph,
  start: number,
  allowed?: Uint8Array
): Int32Array {
  const { fatherOf, motherOf, topologicalOrder } = graph
  if (start === NO_PERSON || allowed?.[start] === 0) return new Int32Array(0)

  const reached = new Uint8Array(fatherOf.length)
  reached[start] = 1
  const ordered = new Int32Array(fatherOf.length)
  let count = 0
  // Whoever leads to a person comes before them, so one pass finds everybody.
  for (const person of topologicalOrder) {
    if (reached[person] === 0) continue
    ordered[count++] = person
    const father = fatherOf[person]
    const mother = motherOf[person]
    if (father !== NO_PERSON && allowed?.[father] !== 0) reached[father] = 1
    if (mother !== NO_PERSON && allowed?.[mother] !== 0) reached[mother] = 1
  }
  return ordered.slice(0, count)
}
