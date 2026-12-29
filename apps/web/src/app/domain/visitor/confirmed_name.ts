import {
  isWholeNameOf,
  nameCloseness,
  SAME_NAME,
  SECOND_UNSAID,
  type ParentSurnames,
} from './name_closeness'
import { isTellingWord } from './name_words'
import type { PersonNames } from './person_names'

/** A typed name that is somebody's by what the tree has, with nothing merely forgiven. */
export interface ConfirmedName {
  /** `nameCloseness`: the whole name, or less a second surname that was not typed. */
  closeness: number
  /** The record has two surnames and both were typed (`isWholeNameOf`). */
  isWhole: boolean
  /** The first surname that was typed, as its telling words. */
  first: string
  /** Whatever was typed after it: the second surname, or empty. */
  second: string
}

/**
 * Whether the tree confirms that a typed name is a person's: their given names, then the
 * first surname of their own record, then nothing that neither the record nor their
 * mother has. It is the evidence that whoever typed it may be this person and that what
 * the tree says of this person counts. "Is this you?" forgives more, because it asks: a
 * record without a surname, a word that nobody can check. Neither is evidence here.
 *
 * The surnames count in their order. A daughter called like her mother carries the
 * father's surname before the mother's, and that is not her mother's name.
 */
export function confirmedName(
  typed: readonly string[],
  names: PersonNames,
  parents: () => ParentSurnames
): ConfirmedName | null {
  const own = names.isWhole ? names.first.slice(0, 1) : names.first
  if (own.length === 0) return null
  // The order first: it is cheap, and a name may have thousands of namesakes.
  const telling = typed.filter(isTellingWord)
  const from = names.given.reduce((count, word) => count + (isTellingWord(word) ? 1 : 0), 0)
  for (let at = 0; at < own.length; at++) if (telling[from + at] !== own[at]) return null
  const isWhole = isWholeNameOf(typed, names)
  const closeness = isWhole ? SAME_NAME : nameCloseness(typed, names, parents)
  if (closeness === null || closeness > SECOND_UNSAID) return null
  return {
    closeness,
    isWhole,
    first: own.join(' '),
    second: telling.slice(from + own.length).join(' '),
  }
}
