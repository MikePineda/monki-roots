import type { PersonRef } from '../tree/person_ref'

/**
 * Why there is no surname to say: nobody recorded the `person`, or not their
 * `surname`. The server can hide the names of the `living`, and then an empty
 * field does not mean that nobody wrote it.
 */
export type MissingSurname = 'person' | 'surname' | 'living'

export function missingSurname(person: PersonRef | null): MissingSurname {
  if (person === null) return 'person'
  return person.living ? 'living' : 'surname'
}
