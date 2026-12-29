import { isRecorded, NO_PERSON, personIndex } from '../genealogy/tree_graph.ts'
import type { TreeGraph } from '../genealogy/tree_graph.ts'

/** What a star without another one has in its place. */
export const NO_STAR = -1

/**
 * Everybody the viewer descends from, each one once. The arrays run in parallel
 * and an entry is a star: the viewer first, then by generation. The parents who
 * hang from the same child are always together, the father first.
 *
 * Whoever is on the way up without being a record of the tree is no star: the walk
 * goes through them, and who is found beyond hangs from the nearest star below, at
 * the generation where they really are.
 */
export interface SpanningTree {
  /** Position in the graph. */
  rows: Int32Array
  /** The star of the nearest one below with a star; `NO_STAR` for the viewer. */
  hangsFrom: Int32Array
  /** By the shortest path. */
  generations: Int32Array
  /** 1 for whoever is reached by more than one path. */
  severalPaths: Uint8Array
  /** The star of each person of the graph; `NO_STAR` for who is no ancestor, and for who is no record. */
  starOf: Int32Array
  /**
   * By graph position, the child through whom the walk found each one, also somebody
   * without a star; `NO_PERSON` for the viewer and for who is no ancestor.
   */
  foundFrom: Int32Array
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
  const foundFrom = new Int32Array(size).fill(NO_PERSON)
  const rows = new Int32Array(size)
  const hangsFrom = new Int32Array(size)
  const generations = new Int32Array(size)
  const links = new Int32Array(size)
  /** Everybody the walk reached, in its order, with how far up and the nearest star at or below them. */
  const reached = new Int32Array(size)
  const distance = new Int32Array(size)
  const starBelow = new Int32Array(size)
  const viewer = personIndex(graph, viewerId)
  reached[0] = rows[0] = viewer
  hangsFrom[0] = NO_STAR
  starOf[viewer] = 0
  let count = 1
  let found = 1
  for (let at = 0; at < found; at++) {
    const child = reached[at]
    for (const parent of [fatherOf[child], motherOf[child]]) {
      if (parent === NO_PERSON) continue
      links[parent]++
      if (foundFrom[parent] !== NO_PERSON || parent === viewer) continue
      foundFrom[parent] = child
      reached[found] = parent
      distance[found] = distance[at] + 1
      starBelow[found] = starBelow[at]
      if (isRecorded(graph, parent)) {
        starOf[parent] = starBelow[found] = count
        rows[count] = parent
        hangsFrom[count] = starBelow[at]
        generations[count] = distance[found]
        count++
      }
      found++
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
      if (parent !== NO_PERSON && starOf[parent] !== NO_STAR) severalPaths[starOf[parent]] = 1
    }
  }
  return {
    rows: rows.slice(0, count),
    hangsFrom: hangsFrom.slice(0, count),
    generations: generations.slice(0, count),
    severalPaths,
    starOf,
    foundFrom,
  }
}
