import { isTellingWord } from './name_words'
import type { PersonNames } from './person_names'

/**
 * The first surnames of the parents of a person, for a typed surname that the person's
 * own record does not have: `null` for a parent the tree does not have, or has without a
 * surname.
 */
export interface ParentSurnames {
  father: readonly string[] | null
  mother: readonly string[] | null
}

/** Everything typed is in the record, and everything of the record was typed. */
export const SAME_NAME = 0
/** The record has a second surname that was not typed. */
export const SECOND_UNSAID = 1
/** A typed surname that nothing in the tree confirms or denies. */
const UNCONFIRMED = 2

/**
 * How near a typed full name is to a person of the tree: `SAME_NAME` for the whole name,
 * more for each thing that is forgiven, `null` when it cannot be that person.
 *
 * The order of the words does not count, nor a particle that is typed or left out. What
 * has to be typed: every given name (one of two is not enough, and a nickname is no
 * given name) and the first surname. What may be left out: the second surname. A typed
 * word that the record does not have is forgiven only where the record has no surname
 * to compare it with: then it has to be the first surname of that parent, and when the
 * tree does not know that one either, nobody can tell and the name counts as far.
 */
export function nameCloseness(
  typed: readonly string[],
  names: PersonNames,
  parents: () => ParentSurnames
): number | null {
  if (names.given.length === 0) return null
  // In a field that nobody could split the first word is the surname; the rest may be the second.
  const first = names.isWhole ? names.first.slice(0, 1) : names.first
  const second = names.isWhole ? names.first.slice(1) : names.second

  const beyondRequired = without(typed, [...names.given, ...first])
  if (beyondRequired === null) return null
  const unsaid = without(beyondRequired, second) === null ? SECOND_UNSAID : 0
  const more = withoutAny(beyondRequired, second).filter(isTellingWord)
  if (more.length === 0) return SAME_NAME + unsaid

  // The record has both surnames, and this is neither of them.
  if (first.length > 0 && second.length > 0) return null
  const { father, mother } = parents()
  const missing = first.length === 0 ? [father, mother] : [mother]
  const unexplained = withoutAny(
    more,
    missing.flatMap((surname) => surname ?? [])
  )
  if (unexplained.length === 0) return SAME_NAME + unsaid
  // A parent without a surname may carry any: nobody can tell.
  return missing.some((surname) => surname === null) ? UNCONFIRMED + unsaid : null
}

const NO_PARENTS: ParentSurnames = { father: null, mother: null }

/**
 * Whether a typed name is the whole name of a person, both surnames included: every
 * word of it is in the record, and the record has two surnames that were both typed.
 * Whoever carries it is that person or a namesake, and never the parent of whoever typed
 * it: a child has the first surname of the mother where a father has his own mother's.
 */
export function isWholeNameOf(typed: readonly string[], names: PersonNames): boolean {
  const hasTwo = names.second.length > 0 || (names.isWhole && names.first.length > 1)
  if (!hasTwo || names.given.length === 0 || !typed.includes(names.given[0])) return false
  return nameCloseness(typed, names, () => NO_PARENTS) === SAME_NAME
}

/**
 * What is left of `words` once each of `wanted` was found among them; `null` when one is
 * missing. A word that is wanted twice has to be there twice.
 */
function without(words: readonly string[], wanted: readonly string[]): string[] | null {
  const rest = [...words]
  for (const word of wanted) {
    const at = rest.indexOf(word)
    if (at === -1) return null
    rest.splice(at, 1)
  }
  return rest
}

/** `words` without one of each of `others` that is among them. */
function withoutAny(words: readonly string[], others: readonly string[]): string[] {
  const rest = [...words]
  for (const word of others) {
    const at = rest.indexOf(word)
    if (at !== -1) rest.splice(at, 1)
  }
  return rest
}
