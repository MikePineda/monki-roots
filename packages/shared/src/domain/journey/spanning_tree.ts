import { NO_PERSON, personIndex } from '../genealogy/tree_graph.ts'
import type { TreeGraph } from '../genealogy/tree_graph.ts'

/** What a star without another one has in its place. */
export const NO_STAR = -1

/**
 * Everybody the viewer descends from, each one once. The arrays run in parallel
 * and an entry is a star: the viewer first, then by generation. The parents who
 * hang from the same child are always together, the father first.
 */
export interface SpanningTree {
  /** Position in the graph. */
  rows: Int32Array
  /** The star of the child it hangs from; `NO_STAR` for the viewer. */
  hangsFrom: Int32Array
  /** By the shortest path. */
  generations: Int32Array
  /** 1 for whoever is reached by more than one path. */
  severalPaths: Uint8Array
  /** The star of each person of the graph; `NO_STAR` for who is no ancestor. */
  starOf: Int32Array
}

/**
 * A walk level by level, the father before the mother: whoever finds a person first is on
 * a shortest path, and of several such paths on the one closest to the father's side.
 * Throws `UnknownPersonError`.
 */
export function spanningTree(graph: TreeGraph, viewerId: string): SpanningTree {
  const { fatherOf, motherOf, topologicalOrder } = graph
  const size = fatherOf.length
  const starOf = new Int32Array(size).fill(NO_STAR)
  const rows = new Int32Array(size)
  const hangsFrom = new Int32Array(size)
  const generations = new Int32Array(size)
  const links = new Int32Array(size)

  const viewer = personIndex(graph, viewerId)
  rows[0] = viewer
  hangsFrom[0] = NO_STAR
  starOf[viewer] = 0
  let count = 1
  for (let star = 0; star < count; star++) {
    for (const parent of [fatherOf[rows[star]], motherOf[rows[star]]]) {
      if (parent === NO_PERSON) continue
      links[parent]++
      if (starOf[parent] !== NO_STAR) continue
      starOf[parent] = count
      rows[count] = parent
      hangsFrom[count] = star
      generations[count] = generations[star] + 1
      count++
    }
  }

  const severalPaths = new Uint8Array(count)
  // Children before their parents: two paths to somebody are two to everybody above.
  for (const row of topologicalOrder) {
    const star = starOf[row]
    if (star === NO_STAR) continue
    if (links[row] > 1) severalPaths[star] = 1
    if (severalPaths[star] === 0) continue
    for (const parent of [fatherOf[row], motherOf[row]]) {
      if (parent !== NO_PERSON) severalPaths[starOf[parent]] = 1
    }
  }
  return {
    rows: rows.slice(0, count),
    hangsFrom: hangsFrom.slice(0, count),
    generations: generations.slice(0, count),
    severalPaths,
    starOf,
  }
}
