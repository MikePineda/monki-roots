import {
  NO_PERSON,
  paternalSurname,
  personIndex,
  shownText,
  type Person,
  type TreeGraph,
} from '@monkiroots/shared'
import { personRef, type PersonRef } from '../tree/person_ref'
import { nameWords, tellingWords } from './name_words'

/**
 * How a side of the family is called. A screen has one sentence for each kind: "Los
 * {surname}", the given names of the couple, or its own words for a side that the tree
 * says nothing about.
 */
export type SideTitle =
  | { kind: 'surname'; surname: string }
  /** One or two given names: of the couple, or of the parent when nobody is above. */
  | { kind: 'names'; names: string[] }
  | { kind: 'unknown' }

/** One side of the family of the root: the parents of its father, or of its mother. */
export interface TreeSide {
  side: 'paternal' | 'maternal'
  /** The father or the mother of the root; `null` when the tree does not have them. */
  parent: PersonRef | null
  /** The couple above that parent. Either may be missing. */
  grandfather: PersonRef | null
  grandmother: PersonRef | null
  title: SideTitle
}

export interface TreeSides {
  paternal: TreeSide
  maternal: TreeSide
}

interface ReadSide {
  parent: Person | null
  couple: (Person | null)[]
  /** The surname of the family on that side, as recorded and as compared. */
  surname: { shown: string; key: string } | null
}

/**
 * The two sides of a tree, from its root, whoever looks at it: the couple of the father's
 * parents and the couple of the mother's. A side is called by its surname, which is the
 * first surname of that parent, or of their father when the parent has none. When both
 * sides carry the same one, neither is told by it, and a side without one has none to be
 * told by: such a side is called by the given names of its couple.
 */
export function treeSides(graph: TreeGraph, rootId: string): TreeSides {
  const root = personIndex(graph, rootId)
  const paternal = readSide(graph, graph.fatherOf[root])
  const maternal = readSide(graph, graph.motherOf[root])
  const isShared = paternal.surname !== null && paternal.surname.key === maternal.surname?.key
  const side = (name: TreeSide['side'], read: ReadSide): TreeSide => {
    const [grandfather, grandmother] = read.couple.map((person) => person && personRef(person))
    return {
      ...{ side: name, parent: read.parent && personRef(read.parent), grandfather, grandmother },
      title: read.surname !== null && !isShared ? surnameTitle(read.surname) : namesTitle(read),
    }
  }
  return { paternal: side('paternal', paternal), maternal: side('maternal', maternal) }
}

function readSide(graph: TreeGraph, parent: number): ReadSide {
  if (parent === NO_PERSON) return { parent: null, couple: [null, null], surname: null }
  const person = (row: number) => (row === NO_PERSON ? null : graph.persons[row])
  const couple = [person(graph.fatherOf[parent]), person(graph.motherOf[parent])]
  const surname = firstSurname(graph, graph.persons[parent]) ?? firstSurname(graph, couple[0])
  return { parent: graph.persons[parent], couple, surname }
}

function firstSurname(graph: TreeGraph, person: Person | null): ReadSide['surname'] {
  const surname = person === null ? null : paternalSurname(graph, person.id)
  if (surname === null) return null
  return { shown: surname.surname, key: tellingWords(nameWords(surname.surname)).join(' ') }
}

function surnameTitle({ shown }: { shown: string }): SideTitle {
  return { kind: 'surname', surname: shown }
}

function namesTitle({ parent, couple }: ReadSide): SideTitle {
  const given = (person: Person | null) => shownText(person?.givenName ?? '')
  const ofCouple = couple.map(given).filter((name) => name !== '')
  const names = ofCouple.length > 0 ? ofCouple : [given(parent)].filter((name) => name !== '')
  return names.length > 0 ? { kind: 'names', names } : { kind: 'unknown' }
}
