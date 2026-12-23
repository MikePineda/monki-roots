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
  const isOpen = (person: number) => person !== NO_PERSON && (!allowed || allowed[person] === 1)
  if (!isOpen(start)) return new Int32Array(0)

  const reached = new Uint8Array(fatherOf.length)
  reached[start] = 1
  const stack = [start]
  let count = 0
  while (stack.length > 0) {
    const person = stack.pop()!
    count++
    for (const parent of [fatherOf[person], motherOf[person]]) {
      if (!isOpen(parent) || reached[parent] === 1) continue
      reached[parent] = 1
      stack.push(parent)
    }
  }

  const ordered = new Int32Array(count)
  let length = 0
  for (const person of topologicalOrder) if (reached[person] === 1) ordered[length++] = person
  return ordered
}
