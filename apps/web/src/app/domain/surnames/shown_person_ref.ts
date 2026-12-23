import { shownText, type Person } from '@monkiroots/shared'
import { personRef, type PersonRef } from '../tree/person_ref'

/** A person by a name without invisible characters, which could turn a sentence around. */
export function shownPersonRef(person: Person): PersonRef {
  return { ...personRef(person), name: shownText(person.displayName) }
}
