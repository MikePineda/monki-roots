import { NO_PERSON } from '@monkiroots/shared'
import { personRef, type PersonRef } from '../tree/person_ref'
import { marriedReading } from './married_reading'
import { nameCloseness } from './name_closeness'
import { nameWords } from './name_words'
import { pageInOrder } from './page_in_order'
import { parentSurnames } from './parent_surnames'
import { isOnSide } from './side_members'
import type { TypedName } from './typed_name'
import type { VisitorFamily } from './visitor_family'
import { withoutWidowhood } from './widow_name'

/** How many of those beside somebody are named to tell them from a namesake. */
const PARTNERS_NAMED = 3

/** Somebody of the tree whom a typed name may be. */
export interface NameCandidate {
  person: PersonRef
  /** On the side that was chosen; `false` for everybody when none was (`both`, `unknown`). */
  onSide: boolean
  /** Their parents and whoever the tree has beside them: what a namesake is told by. Never a year. */
  father: PersonRef | null
  mother: PersonRef | null
  partners: PersonRef[]
  /**
   * How many others of the whole answer, on whatever page, have the very same given names
   * and surnames.
   */
  namesakes: number
  /**
   * What tells this one from every one of those namesakes: the parents when no other has
   * parents of the same names, else whoever is beside them, else `null`. Also `null`
   * without a namesake. It is said of the whole answer, so a later page never takes it
   * back.
   */
  toldApartBy: 'parents' | 'partner' | null
}

/** The answer to "is this you?". */
export interface WhoMayBe {
  /** One page of them, the best first: on the chosen side, then the nearest name. */
  candidates: NameCandidate[]
  /** How many there are in all, on every page. */
  total: number
  /** The page this is, from 0: the next one is asked while `total` says there is more. */
  page: number
  /**
   * Whether the tree names anybody living. Under a policy that hides their names it
   * does not, and no name can be anybody: the list is empty, and this says why.
   */
  livingAreNamed: boolean
}

/** A married name was left out to find them: after everybody whose own name it is. */
const WITHOUT_MARRIED_NAME = 1

interface Found {
  row: number
  closeness: number
  onSide: boolean
}

/**
 * The living persons of the tree that a typed full name may be, and nobody else: who
 * comes in by a link is alive. A name that ends in "de" and a surname is also the name of
 * a woman whom the tree has beside a man of that surname, read without that ending
 * (`marriedReading`); with no such couple the ending is a word of the name like any other.
 * "Viuda de" and what follows is never a part of her own name (`withoutWidowhood`).
 *
 * The order: those on the chosen side first, then the nearest names (`nameCloseness`),
 * then the order of the tree. The side goes before the name because the visitor said it
 * and the name is only compared: two relatives with one name are common in a family, and
 * the one of the side that was chosen is the likelier by far. Nobody is left out by it.
 *
 * Only the page that is asked for is put in order and named (`pageInOrder`): it costs the
 * same whatever its number, and a page past the end is empty.
 */
export function whoMayBe(family: VisitorFamily, { name, side, limit, page }: TypedName): WhoMayBe {
  const { graph } = family.tree
  const words = withoutWidowhood(nameWords(name))
  const found: Found[] = []
  if (words.length > 0) {
    const { wives } = marriedReading(family, words)
    for (const { row, names } of family.livingNamed(words)) {
      const own = nameCloseness(words, names, () => parentSurnames(family, row))
      const married = wives.get(row)
      const closeness =
        married === undefined ? own : Math.min(own ?? Infinity, married + WITHOUT_MARRIED_NAME)
      if (closeness !== null)
        found.push({ row, closeness, onSide: isOnSide(family.sides, row, side) })
    }
  }
  const [at, count] = [Math.max(0, page), Math.max(0, limit)]
  const shown = pageInOrder(found, at * count, count, inOrder)
  const told = toldApart(family, shown, found)
  const ref = (row: number) => (row === NO_PERSON ? null : personRef(graph.persons[row]))
  return {
    candidates: shown.map(({ row, onSide }, position) => ({
      person: personRef(graph.persons[row]),
      onSide,
      father: ref(graph.fatherOf[row]),
      mother: ref(graph.motherOf[row]),
      partners: besideShown(family, row).map((other) => personRef(graph.persons[other])),
      ...told[position],
    })),
    total: found.length,
    page: at,
    livingAreNamed: family.living.length > 0,
  }
}

function inOrder(a: Found, b: Found): number {
  return Number(b.onSide) - Number(a.onSide) || a.closeness - b.closeness || a.row - b.row
}

/** Those beside somebody who are named with them. */
function besideShown(family: VisitorFamily, row: number): readonly number[] {
  return family.besideOf(row).slice(0, PARTNERS_NAMED)
}

type ToldApart = Pick<NameCandidate, 'namesakes' | 'toldApartBy'>

/**
 * For each of `shown`, their namesakes among `all` and what tells them from every one.
 * One pass over the whole answer whatever the page, reading names that the family keeps:
 * what is said of a candidate does not depend on the page they are on.
 */
function toldApart(
  family: VisitorFamily,
  shown: readonly Found[],
  all: readonly Found[]
): ToldApart[] {
  const tallies = shown.map(({ row }) => ({
    ...{ row, namesakes: 0, parents: parentsOf(family, row), partners: partnersOf(family, row) },
    ...{ othersHaveParents: false, othersHavePartners: false },
  }))
  const byName = new Map<string, typeof tallies>()
  for (const tally of tallies) {
    const name = family.nameKeyOf(tally.row)
    byName.set(name, [...(byName.get(name) ?? []), tally])
  }
  for (const { row } of all) {
    const namesakes = byName.get(family.nameKeyOf(row))
    if (namesakes === undefined) continue
    // Read once for each of them, whoever of the page they are a namesake of.
    const [parents, partners] = [parentsOf(family, row), partnersOf(family, row)]
    for (const tally of namesakes) {
      if (tally.row === row) continue
      tally.namesakes++
      tally.othersHaveParents ||= parents === tally.parents
      tally.othersHavePartners ||= partners === tally.partners
    }
  }
  return tallies.map((tally) => {
    if (tally.namesakes === 0) return { namesakes: 0, toldApartBy: null }
    const byParents = tally.parents !== '' && !tally.othersHaveParents
    const byPartner = tally.partners !== '' && !tally.othersHavePartners
    const toldApartBy = byParents ? 'parents' : byPartner ? 'partner' : null
    return { namesakes: tally.namesakes, toldApartBy }
  })
}

/** The names of the parents as one text; empty when the tree names neither. */
function parentsOf(family: VisitorFamily, row: number): string {
  const { fatherOf, motherOf } = family.tree.graph
  const names = [fatherOf[row], motherOf[row]].map((parent) =>
    parent === NO_PERSON ? '' : family.nameKeyOf(parent)
  )
  return names.every((name) => name === '') ? '' : names.join('/')
}

/** The names of those shown beside somebody as one text; empty when the tree names none. */
function partnersOf(family: VisitorFamily, row: number): string {
  const names = besideShown(family, row).map((other) => family.nameKeyOf(other))
  return names
    .filter((name) => name !== '')
    .sort()
    .join('/')
}
