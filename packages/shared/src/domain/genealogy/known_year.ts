import type { Person } from './tree_graph.ts'

/** The year that places a person in time: birth, else death. */
export function bestKnownYear(person: Person): number | null {
  return person.birth?.year ?? person.death?.year ?? null
}
