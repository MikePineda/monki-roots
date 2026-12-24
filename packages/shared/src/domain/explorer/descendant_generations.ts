import { personIndex } from '../genealogy/tree_graph.ts'
import type { TreeGraph } from '../genealogy/tree_graph.ts'

/** Fewest generations down to each descendant, by graph position; the person is 0 and comes first. */
export function descendantGenerations(
  graph: TreeGraph,
  personId: string
): ReadonlyMap<number, number> {
  const { offsets, values } = graph.childrenOf
  const generations = new Map([[personIndex(graph, personId), 0]])
  // A map is walked in the order of arrival, and reaches whoever is added meanwhile.
  for (const [person, generation] of generations) {
    for (const child of values.subarray(offsets[person], offsets[person + 1])) {
      if (!generations.has(child)) generations.set(child, generation + 1)
    }
  }
  return generations
}
