import { paternalSurname, type Person, type TreeGraph } from '@monkiroots/shared'
import { nameWords, tellingWords } from './name_words'

/** The names of a person of the tree, as the words that a typed name is compared with. */
export interface PersonNames {
  /** Every given name. */
  readonly given: readonly string[]
  /** The first surname, which the father passes on; empty without one. */
  readonly first: readonly string[]
  /** What comes after it; empty when nothing does, or nobody could tell. */
  readonly second: readonly string[]
  /**
   * No relative tells where the first surname ends, and the field has several words:
   * `first` is all of them, and may be two surnames.
   */
  readonly isWhole: boolean
}

/**
 * Read through the one reader of surnames (`paternalSurname`): the same split as the
 * page of the surnames and the cards. Somebody with a full name and no parts is known
 * by all its words.
 */
export function personNames(graph: TreeGraph, person: Person): PersonNames {
  const given = tellingWords(nameWords(person.givenName))
  const surname = paternalSurname(graph, person.id)
  if (surname === null) {
    const known = given.length > 0 ? given : tellingWords(nameWords(person.displayName))
    return { given: known, first: [], second: [], isWhole: false }
  }
  const first = tellingWords(nameWords(surname.surname))
  const second = surname.maternal === null ? [] : tellingWords(nameWords(surname.maternal.surname))
  const isWhole = surname.basis === 'whole' && second.length === 0 && first.length > 1
  return { given, first, second, isWhole }
}
