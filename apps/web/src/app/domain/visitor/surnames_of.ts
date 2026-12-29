import type { ParentSurnames } from './name_closeness'
import type { PersonNames } from './person_names'
import { isFirstSurname } from './possible_parents'

/**
 * Whether typed surnames, as their telling words, may be those of a person: the first
 * surname of the record, alone or with a second one that the record or the mother has. A
 * second one that nobody can check may be theirs: the first is.
 */
export function maySurnamesBeOf(
  typed: readonly string[],
  names: PersonNames,
  parents: () => ParentSurnames
): boolean {
  const text = typed.join(' ')
  if (isFirstSurname(text, names)) return true
  if (names.first.length === 0 || !text.startsWith(`${names.first.join(' ')} `)) return false
  const known = names.second.length > 0 ? names.second : parents().mother
  return known === null || typed.slice(names.first.length).join(' ') === known.join(' ')
}
