import { NO_PERSON } from './tree_graph.ts'
import type { TreeGraph } from './tree_graph.ts'

/** One generation above the root, counted two ways. */
export interface GenerationLayer {
  generation: number
  /** Pedigree positions with a known person: one per path from the root. */
  filledPositions: bigint
  /** Different people in those positions. */
  distinctPersons: number
}

/**
 * Layers from the root (generation 0) up to the deepest ancestor. A person
 * reached at several distances counts in each of those generations.
 */
export function generationLayers(graph: TreeGraph, root: number): GenerationLayer[] {
  return [...climbGenerations(graph, root)]
}

/** The same layers one by one, for whoever may stop before the top. */
export function* climbGenerations(graph: TreeGraph, root: number): Generator<GenerationLayer> {
  let current = [root]
  let counts: bigint[] = [1n]
  const slotOf = new Int32Array(graph.persons.length)
  const layerOf = new Int32Array(graph.persons.length).fill(-1)

  for (let generation = 0; current.length > 0; generation++) {
    const above: number[] = []
    const aboveCounts: bigint[] = []
    let filledPositions = 0n
    for (const [slot, person] of current.entries()) {
      filledPositions += counts[slot]
      for (const parent of [graph.fatherOf[person], graph.motherOf[person]]) {
        if (parent === NO_PERSON) continue
        if (layerOf[parent] === generation) {
          aboveCounts[slotOf[parent]] += counts[slot]
          continue
        }
        layerOf[parent] = generation
        slotOf[parent] = above.push(parent) - 1
        aboveCounts.push(counts[slot])
      }
    }
    yield { generation, filledPositions, distinctPersons: current.length }
    current = above
    counts = aboveCounts
  }
}
