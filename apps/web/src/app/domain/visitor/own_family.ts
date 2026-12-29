import { confirmedName, type ConfirmedName } from './confirmed_name'
import type { MarriedReading } from './married_reading'
import { nameReadings } from './name_readings'
import { parentSurnames } from './parent_surnames'
import { isFirstSurname, type PossibleParents } from './possible_parents'
import type { VisitorFamily } from './visitor_family'

/**
 * Alive, with the whole typed name and both surnames (`isWholeNameOf`), or a wife whose
 * married name it is: never their own parent.
 */
export const IS_SELF = 1
/** Of the family that such a person made: never offered as a parent alone, nor as a grandfather. */
export const NOT_A_PARENT = 2
/** Never offered beside a grandfather either. */
export const NOT_A_GRANDMOTHER = 4
/** Has a first surname that a reading of the typed name has: nobody else is compared with it. */
const IS_FOUND = 8

/**
 * The partners, children and grandchildren of every living person whose name and surname
 * the typed ones are (`confirmedName`, or a wife of `marriedReading`). That person may be
 * who typed the name, and then none of these is their parent.
 *
 * Nor would a namesake lose a real parent by it. A child carries the first surname of the
 * father and then the first of the mother, so of these relatives whoever could have a
 * child of the typed name stays:
 *
 * - whose own first surname is all that was typed for a surname: "Ana Thorn", daughter of
 *   Ana Thorn and Brundel Thorn, or Anselm Thorn, called like his grandfather;
 * - a partner, where the typed surnames are the father's and the mother's of a child of
 *   the two: Anselm Wexby Krell, son of Anselm Wexby Krell and of a woman called Krell.
 *
 * A daughter called like her mother, "Ana Thorn Wexby" of Ana Wexby, needs no exception:
 * her name is not her mother's. And two parents found together by both surnames are
 * offered whoever they are: these flags, by graph position, are only for somebody found by
 * one surname.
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
    const typed = confirmedName(words, names, () => parentSurnames(family, row))
    if (typed === null) continue
    if (typed.isWhole) flags[row] |= IS_SELF
    // Of a grandmother the name says nothing, unless it is the whole name of another.
    const always = typed.second === '' ? 0 : NOT_A_GRANDMOTHER
    for (const relative of family.madeBy(row)) {
      flags[relative] |= always
      if ((flags[relative] & (IS_FOUND | NOT_A_PARENT)) !== IS_FOUND) continue
      if (!couldNameAChildSo(family, relative, row, typed)) flags[relative] |= NOT_A_PARENT
    }
  }
  for (const wife of wives.keys()) {
    flags[wife] |= IS_SELF
    for (const relative of family.madeBy(wife)) {
      flags[relative] |= NOT_A_PARENT | NOT_A_GRANDMOTHER
    }
  }
  return flags
}

/** Whether a child of `relative` could have the typed surnames, which are those of `self`. */
function couldNameAChildSo(
  family: VisitorFamily,
  relative: number,
  self: number,
  { first, second }: ConfirmedName
): boolean {
  const { persons } = family.tree.graph
  const has = (row: number, surname: string) => isFirstSurname(surname, family.namesOf(row))
  if (has(relative, second === '' ? first : `${first} ${second}`)) return true
  if (second === '' || !family.besideOf(self).includes(relative)) return false
  const isFather = persons[relative].gender === 'male' || persons[self].gender === 'female'
  const [father, mother] = isFather ? [relative, self] : [self, relative]
  return has(father, first) && has(mother, second)
}
