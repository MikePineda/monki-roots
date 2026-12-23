import { knownGenerations, type KnownGeneration } from '../line_ends/known_generations'
import type { AnnotatedTree } from '../tree/annotated_tree'

/**
 * How much of each generation is known, nearest first and up to the last one with
 * somebody. The living count like anybody recorded: a generation left out, or one
 * place less, would say that somebody in it is alive.
 */
export function cardGenerations({ graph }: AnnotatedTree, viewerId: string): KnownGeneration[] {
  return knownGenerations(graph, viewerId).filter(({ known }) => known > 0)
}
