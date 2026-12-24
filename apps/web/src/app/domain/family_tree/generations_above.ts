import { NO_PERSON, type TreeGraph } from '@monkiroots/shared'

/**
 * How many generations are known above each person, by the longest line and by graph
 * position. One pass over the whole tree, parents before their children.
 */
export function generationsAbove({ topologicalOrder, fatherOf, motherOf }: TreeGraph): Int32Array {
  const above = new Int32Array(topologicalOrder.length)
  for (let at = topologicalOrder.length - 1; at >= 0; at--) {
    const row = topologicalOrder[at]
    for (const parent of [fatherOf[row], motherOf[row]]) {
      if (parent !== NO_PERSON) above[row] = Math.max(above[row], above[parent] + 1)
    }
  }
  return above
}
