import type { Person } from '../tree_graph.ts'

/** Somebody a fact may name: never a living person. */
export interface FactPerson {
  id: string
  name: string
}

/** Whether a fact may name the person: not the living, nor whoever the tree has no name for. */
export function isNameable({ displayName, living }: Person): boolean {
  return !living && displayName.trim() !== ''
}

/** `null` for the living and for whoever the tree has no name for. */
export function factPerson(person: Person): FactPerson | null {
  return isNameable(person) ? { id: person.id, name: person.displayName.trim() } : null
}
