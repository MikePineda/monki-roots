import { foldName, NO_PERSON } from '@monkiroots/shared'
import { personRef, type PersonRef } from '../tree/person_ref'
import { firstInOrder } from './first_in_order'
import { marriedNameStart } from './married_name'
import { nameCloseness, type ParentSurnames } from './name_closeness'
import { nameWords } from './name_words'
import { isOnSide } from './side_members'
import type { TypedName } from './typed_name'
import type { VisitorFamily } from './visitor_family'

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
  /** How many others, of this page and of those before it, are shown with the very same name. */
  namesakes: number
  /**
   * What tells this one from those namesakes: the parents when no other has the same,
   * else whoever is beside them, else `null`. Also `null` without a namesake.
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
 * comes in by a link is alive. A name that ends in "de" and a surname is also read
 * without that ending, which may be a married name (`marriedNameStart`).
 *
 * The order: those on the chosen side first, then the nearest names (`nameCloseness`),
 * then the order of the tree. The side goes before the name because the visitor said it
 * and the name is only compared: two relatives with one name are common in a family, and
 * the one of the side that was chosen is the likelier by far. Nobody is left out by it.
 */
export function whoMayBe(family: VisitorFamily, { name, side, limit, page }: TypedName): WhoMayBe {
  const { graph } = family.tree
  const words = nameWords(name)
  const married = marriedNameStart(words)
  const maiden = married === null ? null : words.slice(0, married)
  const found: Found[] = []
  if (words.length > 0) {
    for (const { row, names } of family.livingNamed(words)) {
      const parents = () => parentSurnames(family, row)
      let closeness = nameCloseness(words, names, parents)
      if (maiden !== null) {
        const without = nameCloseness(maiden, names, parents)
        if (without !== null) {
          closeness = Math.min(closeness ?? Infinity, without + WITHOUT_MARRIED_NAME)
        }
      }
      if (closeness !== null)
        found.push({ row, closeness, onSide: isOnSide(family.sides, row, side) })
    }
  }
  const from = Math.max(0, page) * Math.max(0, limit)
  // Everybody up to this page: a screen that shows more keeps the pages before it.
  const shown = firstInOrder(found, from + Math.max(0, limit), inOrder)
  const ref = (row: number) => (row === NO_PERSON ? null : personRef(graph.persons[row]))
  const listed = shown.map(({ row, onSide }) => ({
    person: personRef(graph.persons[row]),
    onSide,
    father: ref(graph.fatherOf[row]),
    mother: ref(graph.motherOf[row]),
    partners: family
      .besideOf(row)
      .slice(0, PARTNERS_NAMED)
      .map((other) => personRef(graph.persons[other])),
  }))
  return {
    candidates: listed
      .map((candidate) => ({ ...candidate, ...toldApart(candidate, listed) }))
      .slice(from),
    total: found.length,
    page: Math.max(0, page),
    livingAreNamed: family.living.length > 0,
  }
}

function inOrder(a: Found, b: Found): number {
  return Number(b.onSide) - Number(a.onSide) || a.closeness - b.closeness || a.row - b.row
}

type Listed = Omit<NameCandidate, 'namesakes' | 'toldApartBy'>

function toldApart(
  one: Listed,
  all: readonly Listed[]
): Pick<NameCandidate, 'namesakes' | 'toldApartBy'> {
  const name = foldName(one.person.name)
  const namesakes = all.filter((other) => other !== one && foldName(other.person.name) === name)
  if (namesakes.length === 0) return { namesakes: 0, toldApartBy: null }
  const tells = (said: (of: Listed) => string) =>
    said(one) !== '' && namesakes.every((other) => said(other) !== said(one))
  const toldApartBy = tells(parentsOf) ? 'parents' : tells(partnersOf) ? 'partner' : null
  return { namesakes: namesakes.length, toldApartBy }
}

/** The names of the parents as one text; empty when the tree names neither. */
function parentsOf({ father, mother }: Listed): string {
  const names = [father, mother].map((parent) => foldName(parent?.name ?? ''))
  return names.every((name) => name === '') ? '' : names.join('|')
}

function partnersOf({ partners }: Listed): string {
  const names = partners.map(({ name }) => foldName(name)).filter((name) => name !== '')
  return names.sort().join('|')
}

/** The first surname of each parent, for a typed surname that the record of the child lacks. */
function parentSurnames(family: VisitorFamily, row: number): ParentSurnames {
  const { fatherOf, motherOf } = family.tree.graph
  const first = (parent: number) => {
    const names = parent === NO_PERSON ? null : family.namesOf(parent)
    if (names === null || names.first.length === 0) return null
    // Of a field that nobody could split, its first word.
    return names.isWhole ? names.first.slice(0, 1) : names.first
  }
  return { father: first(fatherOf[row]), mother: first(motherOf[row]) }
}
