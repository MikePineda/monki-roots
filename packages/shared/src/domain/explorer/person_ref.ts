import type { Gender, Person } from '../genealogy/tree_graph.ts'

/** Enough to name a person and link to them. */
export interface PersonRef {
  id: string
  /** Empty when the server hides the names of living persons: show a placeholder. */
  name: string
  gender: Gender
  living: boolean
}

export function personRef({ id, displayName, gender, living }: Person): PersonRef {
  return { id, name: displayName, gender, living }
}
