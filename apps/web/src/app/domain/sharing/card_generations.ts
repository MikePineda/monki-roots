import {
  GENERATIONS_COUNTED,
  knownGenerations,
  type KnownGeneration,
} from '../line_ends/known_generations'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { livingGenerations } from './living_generations'

/**
 * How much of each generation is known, nearest first and up to the last one with
 * somebody. A generation with somebody alive is left out: "1 of my 2 parents"
 * would tell which one is.
 */
export function cardGenerations({ graph }: AnnotatedTree, viewerId: string): KnownGeneration[] {
  const living = new Set(livingGenerations(graph, viewerId, GENERATIONS_COUNTED))
  return knownGenerations(graph, viewerId).filter(
    ({ generation, known }) => known > 0 && !living.has(generation)
  )
}
