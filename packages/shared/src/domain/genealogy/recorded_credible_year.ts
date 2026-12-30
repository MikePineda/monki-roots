import { credibleYears } from './credible_years.ts'
import type { TreeGraph } from './tree_graph.ts'

/**
 * The year somebody recorded for a birth or a death, by graph position; `null` without
 * one, and when it cannot be true (`credibleYears`). Never one worked out.
 */
export function credibleEventYear(
  graph: TreeGraph,
  row: number,
  event: 'birth' | 'death'
): number | null {
  const { birthHolds, deathHolds } = credibleYears(graph)[row]
  const holds = event === 'birth' ? birthHolds : deathHolds
  return holds ? (graph.persons[row][event]?.year ?? null) : null
}

/** The best of them: birth, else death. What `bestKnownYear` is before there is a graph. */
export function recordedCredibleYear(graph: TreeGraph, row: number): number | null {
  return credibleEventYear(graph, row, 'birth') ?? credibleEventYear(graph, row, 'death')
}
