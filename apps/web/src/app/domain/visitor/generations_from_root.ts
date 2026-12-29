import { NO_PERSON, type TreeGraph } from '@monkiroots/shared'

/** Nothing ties this person to the root: no generation can be said. */
export const NO_GENERATION = -(2 ** 31)

/**
 * The generation of everybody counted from the root, by graph position: 0 for the root,
 * its siblings and its partners, 1 for the parents and theirs, -1 for the children. It
 * is the one on the shortest way through parents, children and couples; the first that
 * is found counts where several do. `NO_GENERATION` for whoever nothing ties to the root.
 * It places somebody without a date in time, roughly: a generation above is a generation
 * earlier.
 */
export function generationsFromRoot(graph: TreeGraph, root: number): Int32Array {
  const { fatherOf, motherOf, childrenOf, partnersOf } = graph
  const generations = new Int32Array(graph.persons.length).fill(NO_GENERATION)
  const waiting = new Int32Array(graph.persons.length)
  let [next, last] = [0, 0]
  const place = (row: number, generation: number) => {
    if (row === NO_PERSON || generations[row] !== NO_GENERATION) return
    generations[row] = generation
    waiting[last++] = row
  }
  place(root, 0)
  while (next < last) {
    const row = waiting[next++]
    const generation = generations[row]
    place(fatherOf[row], generation + 1)
    place(motherOf[row], generation + 1)
    for (let at = partnersOf.offsets[row]; at < partnersOf.offsets[row + 1]; at++) {
      place(partnersOf.values[at], generation)
    }
    for (let at = childrenOf.offsets[row]; at < childrenOf.offsets[row + 1]; at++) {
      place(childrenOf.values[at], generation - 1)
    }
  }
  return generations
}
