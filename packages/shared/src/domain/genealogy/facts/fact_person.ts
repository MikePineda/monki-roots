import type { Person } from '../tree_graph.ts'

/** Somebody a fact may name: never a living person. */
export interface FactPerson {
  id: string
  name: string
}

/** `null` for the living and for whoever the tree has no name for. */
export function factPerson({ id, displayName, living }: Person): FactPerson | null {
  const name = displayName.trim()
  return living || name === '' ? null : { id, name }
}
