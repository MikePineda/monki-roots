import type { Person } from './tree_graph.ts'

/**
 * The recorded year of a person: birth, else death. For an import, where there is no graph
 * yet. What places them in time is `credibleYears`.
 */
export function bestKnownYear(person: Person): number | null {
  return person.birth?.year ?? person.death?.year ?? null
}
