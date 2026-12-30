import { isRecorded } from '@monkiroots/shared'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { recordedYear } from '../tree/person_year'
import { mayHaveAdultDescendant, type RecordedLife } from './adult_descendant_span'
import { mayHaveLivingDescendant, type PossibleAncestor } from './living_descendant_span'
import type { PersonNames } from './person_names'

/** Could be the parent of an adult who is alive. */
export const AS_PARENT = 1
/** Could be a grandparent of one. */
export const AS_GRANDPARENT = 2

/** Who of a tree could be a parent or a grandparent of an adult alive, found by first surname. */
export interface PossibleParents {
  /** `AS_PARENT`, `AS_GRANDPARENT`, both or 0, by graph position. */
  readonly can: Uint8Array
  /**
   * Graph positions by first surname, as its telling words. Somebody whose surname field
   * nobody could split is under each beginning of it: it may be one surname or two.
   */
  readonly byFirstSurname: ReadonlyMap<string, readonly number[]>
  /**
   * How long ago each of them was born, in years and by graph position: the known or
   * estimated year of the dead, the recorded one of the living where the tree shows it.
   * `UNKNOWN_AGE` without one. It orders an answer and is never part of it.
   */
  readonly bornAgo: Uint16Array
  /**
   * `IS_LIVING`, and `IS_FEMALE` or `IS_MALE` where the tree knows it, by graph position:
   * of every record that is not a legend, also of whoever can be neither.
   */
  readonly traits: Uint8Array
  /** What `surnameRoles` has read so far, by first surname. */
  readonly roles: Map<string, SurnameRoles>
}

/** Those of one first surname by what they could be, in the order of the tree. */
export interface SurnameRoles {
  /** Not a woman, and could be a father or a grandfather. */
  readonly men: readonly number[]
  /** Those of them who could be the father. */
  readonly fathers: readonly number[]
  /** Not a man, and could be the mother. */
  readonly mothers: readonly number[]
}

const NOBODY: SurnameRoles = { men: [], fathers: [], mothers: [] }

/**
 * Read once for a surname and kept: a name is typed letter by letter, and in a family
 * where thousands share a surname nobody is sorted into the three again at each one.
 */
export function surnameRoles(possible: PossibleParents, firstSurname: string): SurnameRoles {
  const { can, traits, roles, byFirstSurname } = possible
  const rows = byFirstSurname.get(firstSurname)
  if (rows === undefined) return NOBODY
  let known = roles.get(firstSurname)
  if (known === undefined) {
    const men = rows.filter((row) => (traits[row] & IS_FEMALE) === 0)
    known = {
      men,
      fathers: men.filter((row) => (can[row] & AS_PARENT) !== 0),
      mothers: rows.filter((row) => (traits[row] & IS_MALE) === 0 && (can[row] & AS_PARENT) !== 0),
    }
    roles.set(firstSurname, known)
  }
  return known
}

/** What `traits` says of each of them: all that the order of an answer reads of a person. */
export const IS_LIVING = 1
export const IS_FEMALE = 2
export const IS_MALE = 4

/** Nothing says when they were born: after everybody of whom something does. */
export const UNKNOWN_AGE = 4095

/**
 * Read once for a year. This is the wide rule, of what is possible: whoever could have a
 * child or a grandchild alive (`mayHaveLivingDescendant`) who is grown up by now
 * (`mayHaveAdultDescendant`). What is likely is the order of the answer, not this. Nobody
 * from before the legend cutoff is in it, whatever their dates say, and nobody who is a
 * place in the family without a record. The names are read only of whoever passes the
 * rule of the years: in a deep tree that is a small part of it.
 */
export function possibleParents(
  tree: AnnotatedTree,
  generations: Int32Array,
  thisYear: number,
  namesOf: (row: number) => PersonNames
): PossibleParents {
  const { graph, reliability, yearOf } = tree
  const can = new Uint8Array(graph.persons.length)
  const bornAgo = new Uint16Array(graph.persons.length).fill(UNKNOWN_AGE)
  const traits = new Uint8Array(graph.persons.length)
  const byFirstSurname = new Map<string, number[]>()
  for (const [row, person] of graph.persons.entries()) {
    if (!isRecorded(graph, row) || reliability.get(person.id) === 'legendary') continue
    const { living, gender } = person
    traits[row] =
      (living ? IS_LIVING : 0) | (gender === 'female' ? IS_FEMALE : gender === 'male' ? IS_MALE : 0)
    const life: RecordedLife = {
      born: recordedYear(person.birth),
      died: recordedYear(person.death),
    }
    // The earlier of the written birth and the credible year. Nobody is offered for a birth
    // worked out in the place of a wrong one (1955 for "born 1800, died 2015"), nor for a
    // limit of our days ("before 2020").
    const credible = living ? null : (yearOf(person)?.year ?? null)
    const year = living ? null : earlierOf(life.born, credible)
    const about: PossibleAncestor = { living, gender, generation: generations[row], year }
    const may = (steps: 1 | 2) =>
      mayHaveLivingDescendant(about, steps, thisYear) &&
      mayHaveAdultDescendant(life, steps, thisYear)
    // Whoever could be a parent is in the list of the surname, also when too young a grandparent.
    can[row] = (may(1) ? AS_PARENT : 0) | (may(2) ? AS_GRANDPARENT : 0)
    if (can[row] === 0) continue
    const born = living ? life.born : year
    if (born !== null) bornAgo[row] = Math.min(UNKNOWN_AGE - 1, Math.max(0, thisYear - born))
    for (const key of firstSurnameKeys(namesOf(row))) {
      const rows = byFirstSurname.get(key)
      if (rows === undefined) byFirstSurname.set(key, [row])
      else rows.push(row)
    }
  }
  return { can, byFirstSurname, bornAgo, traits, roles: new Map() }
}

function earlierOf(a: number | null, b: number | null): number | null {
  return a === null || b === null ? (a ?? b) : Math.min(a, b)
}

/** The texts a first surname is found by: one, or each beginning of a field nobody could split. */
export function firstSurnameKeys({ first, isWhole }: PersonNames): string[] {
  if (first.length === 0) return []
  if (!isWhole) return [first.join(' ')]
  return first.map((_, at) => first.slice(0, at + 1).join(' '))
}

/** Whether a person is found by this text: one of `firstSurnameKeys`, without making them. */
export function isFirstSurname(text: string, names: PersonNames): boolean {
  if (names.first.length === 1) return names.first[0] === text
  return firstSurnameKeys(names).includes(text)
}
