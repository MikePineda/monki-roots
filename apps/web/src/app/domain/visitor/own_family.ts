import { confirmedName } from './confirmed_name'
import type { MarriedReading } from './married_reading'
import { nameCloseness } from './name_closeness'
import { nameReadings } from './name_readings'
import { parentSurnames } from './parent_surnames'
import type { PossibleParents } from './possible_parents'
import type { VisitorFamily } from './visitor_family'

/** Whoever may have typed the name, or is of the family they made: never a whole answer. */
export const MAY_BE_OWN = 1
/** Nor offered as a parent alone, nor as a grandfather: the name is no name of a child of theirs. */
export const NOT_A_PARENT = 2
/** Nor beside a grandfather. */
export const NOT_A_GRANDMOTHER = 4
/** Has a first surname that a reading of the typed name has: nobody else is compared with it. */
const IS_FOUND = 8

/**
 * Every living person whom a typed name may be (`nameCloseness`, or a wife of
 * `marriedReading`), and the partners, children and grandchildren of each, as flags by
 * graph position. That person may be who typed the name, and then none of these is their
 * parent: nobody of them is ever offered as a whole answer in one press.
 *
 * Where the tree confirms the name (`confirmedName`) they are left out too, unless a
 * namesake who typed it would lose a real parent by that. A child carries the
 * first surname of the father and then the first of the mother, so of these relatives
 * whoever could have a child of the typed name stays, with a question:
 *
 * - whose own first surname is all that was typed for a surname: "Ana Thorn", daughter of
 *   Ana Thorn and Brundel Thorn, or Anselm Thorn, called like his grandfather;
 * - a partner, where the typed surnames are the father's and the mother's of a child of
 *   the two: Anselm Wexby Krell, son of Anselm Wexby Krell and of a woman called Krell.
 *
 * A daughter called like her mother, "Ana Thorn Wexby" of Ana Wexby, needs no exception:
 * her name is not her mother's. And two parents found together by both surnames are
 * offered whoever they are: leaving out is only for somebody found by one surname.
 */
export function ownFamily(
  family: VisitorFamily,
  { byFirstSurname }: PossibleParents,
  words: readonly string[],
  { wives }: MarriedReading
): Uint8Array {
  const flags = new Uint8Array(family.tree.graph.persons.length)
  const surnames = nameReadings(words).flatMap(({ first, second }) => [first, second])
  for (const surname of new Set(surnames)) {
    for (const row of byFirstSurname.get(surname) ?? []) flags[row] |= IS_FOUND
  }
  for (const { row, names } of family.livingNamed(words)) {
    const parents = () => parentSurnames(family, row)
    // To ask, it is enough that nothing speaks against it; to leave out, it is not.
    if (nameCloseness(words, names, parents) === null) continue
    flags[row] |= MAY_BE_OWN
    for (const relative of family.madeBy(row)) flags[relative] |= MAY_BE_OWN
    const typed = confirmedName(words, names, parents)
    if (typed === null) continue
    // A child has the first surname of the mother where a father has his own mother's.
    if (typed.isWhole) flags[row] |= NOT_A_PARENT | NOT_A_GRANDMOTHER
    // Of a grandmother the name says nothing, unless it is the whole name of another.
    const always = typed.second === '' ? 0 : NOT_A_GRANDMOTHER
    const surnames = `${typed.first} ${typed.second}`.trim().split(' ')
    for (const relative of family.madeBy(row)) {
      flags[relative] |= always
      if ((flags[relative] & (IS_FOUND | NOT_A_PARENT)) !== IS_FOUND) continue
      if (!couldNameAChildSo(family, relative, row, surnames)) flags[relative] |= NOT_A_PARENT
    }
  }
  for (const wife of wives.keys()) {
    for (const own of [wife, ...family.madeBy(wife)]) {
      flags[own] |= MAY_BE_OWN | NOT_A_PARENT | NOT_A_GRANDMOTHER
    }
  }
  return flags
}

/** Whether a child of `relative` could have the typed surnames, which are those of `self`. */
function couldNameAChildSo(
  family: VisitorFamily,
  relative: number,
  self: number,
  surnames: readonly string[]
): boolean {
  const { persons } = family.tree.graph
  if (isBeginning(surnames, family.namesOf(relative).first)) return true
  if (!family.besideOf(self).includes(relative)) return false
  const isFather = persons[relative].gender === 'male' || persons[self].gender === 'female'
  const [father, mother] = (isFather ? [relative, self] : [self, relative]).map(
    (row) => family.namesOf(row).first
  )
  return surnames.some(
    (_, at) =>
      at > 0 &&
      isBeginning(surnames.slice(0, at), father) &&
      isBeginning(surnames.slice(at), mother)
  )
}

/**
 * Whether these are the first words of a surname. A record may hold two surnames as one
 * ("Skrin de la Torre"), so its beginning may be all of it that a child carries.
 */
function isBeginning(words: readonly string[], surname: readonly string[]): boolean {
  return words.every((word, at) => surname[at] === word)
}
