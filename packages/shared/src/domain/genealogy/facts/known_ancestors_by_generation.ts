import { climbGenerations } from '../generation_layers.ts'
import { personIndex } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'

/** "Known N of 2^g". */
export interface KnownGeneration {
  /** 1 for the parents. */
  generation: number
  /** Positions of the pedigree with a known person: somebody reached by two paths fills two. */
  known: number
  expected: number
}

/**
 * The scan stops here. No tree is half known so far up, a collapsed one costs
 * ever more to climb, and 2^50 still fits a number exactly.
 */
export const LAST_COUNTED_GENERATION = 50

export interface KnownAncestorsByGenerationFact {
  kind: 'known_ancestors_by_generation'
  /** The last generation without a gap; `null` when a parent is missing. */
  lastComplete: KnownGeneration | null
  /** The first with somebody in it but fewer than half known; `null` when there is none. */
  firstSparse: KnownGeneration | null
}

/**
 * Up to `LAST_COUNTED_GENERATION`. Counts only, so the living count too and
 * nobody is named. Generations do not tie.
 */
export function knownAncestorsByGeneration(
  graph: TreeGraph,
  viewerId: string
): KnownAncestorsByGenerationFact | null {
  let lastComplete: KnownGeneration | null = null
  let firstSparse: KnownGeneration | null = null
  for (const { generation, filledPositions } of climbGenerations(
    graph,
    personIndex(graph, viewerId)
  )) {
    if (generation === 0) continue
    if (generation > LAST_COUNTED_GENERATION) break
    const expected = 2 ** generation
    const layer = { generation, known: Number(filledPositions), expected }
    if (layer.known === expected) lastComplete = layer
    if (layer.known * 2 >= expected) continue
    // Nothing above a gap is complete again.
    firstSparse = layer
    break
  }
  if (lastComplete === null && firstSparse === null) return null
  return { kind: 'known_ancestors_by_generation', lastComplete, firstSparse }
}
