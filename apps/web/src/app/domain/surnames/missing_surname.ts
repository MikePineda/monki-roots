import { isDeviceOnly } from '../tree/device_only_person'
import type { PersonRef } from '../tree/person_ref'

/**
 * Why there is no surname to say: nobody recorded the `person`, or not their
 * `surname`. The server can hide the names of the `living`, and then an empty
 * field does not mean that nobody wrote it. Whoever is `outside` exists on a device
 * only: the tree does not have them, and so not their surname either.
 */
export type MissingSurname = 'person' | 'surname' | 'living' | 'outside'

export function missingSurname(person: PersonRef | null): MissingSurname {
  if (person === null) return 'person'
  if (isDeviceOnly(person.id)) return 'outside'
  return person.living ? 'living' : 'surname'
}
