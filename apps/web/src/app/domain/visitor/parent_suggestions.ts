import type { TreeGraph, VisitorSide } from '@monkiroots/shared'
import type { DescendantInvitation } from '../invitation/invitation_address'
import type { DescendantLine } from '../tree/descendant_line'
import type { DescendantViewer } from '../tree/descendant_viewer'
import { personRef, type PersonRef } from '../tree/person_ref'
import { nameReadings } from './name_readings'
import { nameWords } from './name_words'
import { AS_PARENT } from './possible_parents'
import { childRows, rowsBeside } from './rows_beside'
import { isOnSide } from './side_members'
import type { VisitorFamily } from './visitor_family'

/** How many relatives are named to tell a suggestion from another with the same names. */
const RELATIVES_NAMED = 4

/**
 * Whose child a visitor may be: the two parents at once, one parent, or the parents of
 * the father. The order of the kinds is the order of the list.
 */
export const SUGGESTION_KINDS = ['couple', 'father', 'mother', 'grandparents'] as const

export type SuggestionKind = (typeof SUGGESTION_KINDS)[number]

/** "Are you a child of these two?": persons of the tree whom a typed name points at. */
export interface ParentSuggestion {
  kind: SuggestionKind
  /** The father of a couple, the one parent, or the father's father. */
  person: PersonRef
  /** The mother of a couple, or the father's mother when the tree has her beside him. */
  partner: PersonRef | null
  /** Whoever else the tree has beside a parent alone: what tells them from a namesake. */
  beside: PersonRef[]
  /** Some of the children the tree has of them, of both when they are two. */
  children: PersonRef[]
  /** On the side that was chosen; `false` for everybody when none was. */
  onSide: boolean
  /**
   * What choosing it means when nothing is left to ask: the viewer to draw the tree from
   * (`TreeStore.chooseDescendantOf`), and one press is the whole answer.
   */
  viewer: DescendantViewer | null
  /**
   * What is still to ask when something is: the question of a link that says how far
   * below and not through whom (`{ kind: 'invitedDescendant', of: asks }`), whose answer
   * is the viewer. Exactly one of `viewer` and `asks` is set.
   */
  asks: DescendantInvitation | null
  /** What the typed name says of the way up, for the screen that asks: a hint, never an answer. */
  said: DescendantLine
}

export interface ParentsMayBe {
  /** Couples first, then a parent alone, then grandparents; on the chosen side first in each. */
  suggestions: ParentSuggestion[]
  /** How many there are in all, also beyond the list. */
  total: number
}

interface Found {
  kind: SuggestionKind
  person: number
  partner: number | null
  onSide: boolean
  /** How many typed words the surnames of the reading took. */
  surnameWords: number
}

/**
 * For somebody the tree does not have, from their typed full name, in the Hispanic order:
 * the first surname is the first of the father, the second the first of the mother. Each
 * reading of the name (`nameReadings`) is tried against the surnames of whoever could
 * have a living child, and every reading that finds somebody is kept:
 *
 * - a couple of the tree, as two parents of a child or as partners, whose man carries the
 *   typed first surname and whose woman the second: both parents in one answer;
 * - without such a couple, each person who could be the father by the first surname, or
 *   the mother by the second, unless another reading found them in a couple;
 * - without a father, the men who could be the father's father, since the first surname
 *   goes from father to father, each with whoever the tree has beside him.
 *
 * Nothing the surname cannot tell is made up. A parent alone who has somebody beside
 * them, and every grandparent, leave a question (`asks`): whether the visitor descends
 * from that partner too, and through which child. A person whose gender the tree does
 * not know may be either parent; a woman is never a father, nor a man a mother.
 */
export function parentsMayBe(
  family: VisitorFamily,
  typed: string,
  side: VisitorSide,
  thisYear: number,
  limit: number
): ParentsMayBe {
  const { graph } = family.tree
  if (!family.takesOutsiders) return { suggestions: [], total: 0 }
  const { can, byFirstSurname } = family.possibleParents(thisYear)
  const found = new Map<string, Found>()
  const add = (kind: SuggestionKind, person: number, partner: number | null, words: number) => {
    const pair =
      partner === null ? `${person}` : `${Math.min(person, partner)},${Math.max(person, partner)}`
    const key = `${kind === 'couple' || kind === 'grandparents' ? kind : 'parent'}:${pair}`
    if (found.has(key)) return
    const onSide = [person, partner].some(
      (row) => row !== null && isOnSide(family.sides, row, side)
    )
    found.set(key, { kind, person, partner, onSide, surnameWords: words })
  }
  const mayBe = (role: 'father' | 'mother', row: number) =>
    graph.persons[row].gender !== (role === 'father' ? 'female' : 'male')

  for (const { first, second, surnameWords } of nameReadings(nameWords(typed))) {
    const men = (byFirstSurname.get(first) ?? []).filter((row) => mayBe('father', row))
    const fathers = men.filter((row) => (can[row] & AS_PARENT) !== 0)
    const mothers = (second === '' ? [] : (byFirstSurname.get(second) ?? [])).filter(
      (row) => mayBe('mother', row) && (can[row] & AS_PARENT) !== 0
    )
    let couples = 0
    for (const father of fathers) {
      for (const mother of rowsBeside(graph, father)) {
        if (!mothers.includes(mother)) continue
        add('couple', father, mother, surnameWords)
        couples++
      }
    }
    if (couples === 0) {
      for (const father of fathers) add('father', father, null, surnameWords)
      for (const mother of mothers) add('mother', mother, null, surnameWords)
    }
    if (fathers.length > 0) continue
    for (const grandfather of men) {
      const beside = rowsBeside(graph, grandfather).filter((row) => mayBe('mother', row))
      if (beside.length === 0) add('grandparents', grandfather, null, surnameWords)
      for (const grandmother of beside) add('grandparents', grandfather, grandmother, surnameWords)
    }
  }

  // Whoever was found with the other parent is not offered alone as well.
  const inCouple = new Set<number>()
  for (const { kind, person, partner } of found.values()) {
    if (kind === 'couple') inCouple.add(person).add(partner!)
  }
  const kept = [...found.values()].filter(
    ({ kind, person }) => (kind !== 'father' && kind !== 'mother') || !inCouple.has(person)
  )
  const order = (kind: SuggestionKind) => SUGGESTION_KINDS.indexOf(kind)
  const ranked = kept.sort(
    (a, b) =>
      order(a.kind) - order(b.kind) ||
      Number(b.onSide) - Number(a.onSide) ||
      b.surnameWords - a.surnameWords ||
      a.person - b.person ||
      (a.partner ?? -1) - (b.partner ?? -1)
  )
  return {
    suggestions: ranked.slice(0, Math.max(0, limit)).map((one) => suggestion(graph, one)),
    total: ranked.length,
  }
}

function suggestion(graph: TreeGraph, { kind, person, partner, onSide }: Found): ParentSuggestion {
  const ref = (row: number) => personRef(graph.persons[row])
  const personId = graph.persons[person].id
  const beside = rowsBeside(graph, person)
  const said: DescendantLine =
    kind === 'grandparents' ? ['father', 'father'] : [kind === 'mother' ? 'mother' : 'father']
  // Both parents were found, or nobody is beside the one: nothing is left to ask.
  const isWhole = kind === 'couple' || (kind !== 'grandparents' && beside.length === 0)
  const partnerId = partner === null ? null : graph.persons[partner].id
  return {
    ...{ kind, person: ref(person), partner: partner === null ? null : ref(partner), onSide },
    beside: partner === null ? beside.slice(0, RELATIVES_NAMED).map(ref) : [],
    children: childRows(graph, person, partner).slice(0, RELATIVES_NAMED).map(ref),
    viewer: isWhole ? { personId, line: said, partnerId } : null,
    asks: isWhole
      ? null
      : { kind: 'descendant', personId, steps: said.length as 1 | 2, line: null, partnerId: null },
    said,
  }
}
