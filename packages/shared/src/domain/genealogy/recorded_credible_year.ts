import { BIRTH_HOLDS, yearsThatHold, DEATH_HOLDS } from './credible_years.ts'
import type { Person, TreeGraph } from './tree_graph.ts'

/**
 * The year somebody recorded for a birth or a death, by graph position; `null` without
 * one, and when it cannot be true (`credibleYears`). Never one worked out.
 */
export function credibleEventYear(
  graph: TreeGraph,
  row: number,
  event: 'birth' | 'death'
): number | null {
  const person = graph.persons[row]
  // Without a year there is nothing to ask.
  if ((person[event]?.year ?? null) === null) return null
  return eventYearThatHolds(person, yearsThatHold(graph, row), event)
}

/** The same for whoever goes through many persons and has the `credibleYearFlags` at hand. */
export function eventYearThatHolds(
  person: Person,
  flags: number,
  event: 'birth' | 'death'
): number | null {
  const holds = event === 'birth' ? BIRTH_HOLDS : DEATH_HOLDS
  return (flags & holds) !== 0 ? (person[event]?.year ?? null) : null
}

/** The best of them: birth, else death. What `bestKnownYear` is before there is a graph. */
export function recordedCredibleYear(graph: TreeGraph, row: number): number | null {
  return credibleEventYear(graph, row, 'birth') ?? credibleEventYear(graph, row, 'death')
}
