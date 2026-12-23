import { NO_PERSON } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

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
  for (const layer of climb(graph, viewerAncestry(graph, viewerId).viewer)) {
    if (layer.known === layer.expected) lastComplete = layer
    if (layer.known * 2 >= layer.expected) continue
    // Nothing above a gap is complete again.
    firstSparse = layer
    break
  }
  if (lastComplete === null && firstSparse === null) return null
  return { kind: 'known_ancestors_by_generation', lastComplete, firstSparse }
}

/**
 * The generations with somebody in them, up to the last one counted. The same as
 * `climbGenerations`, whose counts have no limit and need big numbers.
 */
function* climb(graph: TreeGraph, viewer: number): Generator<KnownGeneration> {
  const { fatherOf, motherOf } = graph
  let current = [viewer]
  /** Paths to each person of the generation, by graph position; 0 for everybody else. */
  let paths = new Float64Array(fatherOf.length)
  let pathsAbove = new Float64Array(fatherOf.length)
  paths[viewer] = 1
  for (let generation = 1; generation <= LAST_COUNTED_GENERATION; generation++) {
    const above: number[] = []
    let known = 0
    for (const person of current) {
      for (let slot = 0; slot < 2; slot++) {
        const parent = slot === 0 ? fatherOf[person] : motherOf[person]
        if (parent === NO_PERSON) continue
        if (pathsAbove[parent] === 0) above.push(parent)
        pathsAbove[parent] += paths[person]
        known += paths[person]
      }
      paths[person] = 0
    }
    if (known === 0) return
    yield { generation, known, expected: 2 ** generation }
    current = above
    ;[paths, pathsAbove] = [pathsAbove, paths]
  }
}
