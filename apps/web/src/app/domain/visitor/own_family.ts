import { confirmedName, type ConfirmedName } from './confirmed_name'
import type { MarriedReading } from './married_reading'
import { nameCloseness } from './name_closeness'
import type { KindOfRelative, Namesakes } from './namesakes'
import { parentSurnames } from './parent_surnames'
import type { PossibleParents } from './possible_parents'
import type { VisitorFamily } from './visitor_family'

/** Whoever may have typed the name, or is of the family they made: never a whole answer. */
export const MAY_BE_OWN = 1
/** Nor offered as a parent alone, nor as a grandfather: the name is no name of a child of theirs. */
export const NOT_A_PARENT = 2
/** Nor beside a grandfather. */
export const NOT_A_GRANDMOTHER = 4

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
  possible: PossibleParents,
  words: readonly string[],
  { wives }: MarriedReading
): Uint8Array {
  const flags = new Uint8Array(family.tree.graph.persons.length)
  for (const namesakes of family.namesakesNamed(words, possible)) {
    const { names, rows } = namesakes
    let ofKind: Uint8Array | null = null
    for (let at = 0; at < rows.length;) {
      let isOfTheirParents = false
      const parents = () => {
        isOfTheirParents = true
        return parentSurnames(family, rows[at])
      }
      // To ask, it is enough that nothing speaks against it; to leave out, it is not.
      const mayBe = nameCloseness(words, names, parents) !== null
      const typed = mayBe ? confirmedName(words, names, parents) : null
      // What the parents did not decide is the same for every namesake.
      const end = isOfTheirParents ? at + 1 : rows.length
      if (mayBe) {
        // A child has the first surname of the mother where a father has his own mother's.
        const own = typed?.isWhole ? MAY_BE_OWN | NOT_A_PARENT | NOT_A_GRANDMOTHER : MAY_BE_OWN
        for (let each = at; each < end; each++) flags[rows[each]] |= own
        // Whichever of them it is, a confirmed name has the same surnames.
        if (typed !== null) ofKind ??= flagsByKind(namesakes, typed)
        const { relatives, kindOf, from } = namesakes.made
        for (let each = from[at]; each < from[end]; each++) {
          flags[relatives[each]] |= typed === null ? MAY_BE_OWN : ofKind![kindOf[each]]
        }
      }
      at = end
    }
  }
  for (const wife of wives.keys()) {
    for (const own of [wife, ...family.madeBy(wife)]) {
      flags[own] |= MAY_BE_OWN | NOT_A_PARENT | NOT_A_GRANDMOTHER
    }
  }
  return flags
}

/** What a confirmed name says of each kind of relative of whoever has it. */
function flagsByKind(
  { names, made: { kinds, kindsByWord } }: Namesakes,
  { first, second }: ConfirmedName
): Uint8Array {
  // Of a grandmother the name says nothing, unless it is the whole name of another.
  const always = second === '' ? MAY_BE_OWN : MAY_BE_OWN | NOT_A_GRANDMOTHER
  const surnames = `${first} ${second}`.trim().split(' ')
  const flags = new Uint8Array(kinds.length).fill(always | NOT_A_PARENT)
  // Whoever could name a child so has a surname that begins with a typed word.
  for (const word of new Set(surnames)) {
    for (const kind of kindsByWord.get(word) ?? []) {
      if (couldNameAChildSo(kinds[kind], names.first, surnames)) flags[kind] = always
    }
  }
  return flags
}

/**
 * Whether a child of such a relative could have the typed surnames, which are those of a
 * namesake whose own first surname is `own`.
 */
function couldNameAChildSo(
  { first, isPartner, isFather }: KindOfRelative,
  own: readonly string[],
  surnames: readonly string[]
): boolean {
  if (isBeginning(surnames, first)) return true
  if (!isPartner) return false
  const [father, mother] = isFather ? [first, own] : [own, first]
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
