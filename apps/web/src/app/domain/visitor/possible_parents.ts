import { isRecorded } from '@monkiroots/shared'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { mayHaveLivingDescendant, type PossibleAncestor } from './living_descendant_span'
import type { PersonNames } from './person_names'

/** Could be the parent of somebody alive. */
export const AS_PARENT = 1
/** Could be a grandparent of somebody alive. */
export const AS_GRANDPARENT = 2

/** Who of a tree could be a parent or a grandparent of somebody alive, found by first surname. */
export interface PossibleParents {
  /** `AS_PARENT`, `AS_GRANDPARENT`, both or 0, by graph position. */
  readonly can: Uint8Array
  /**
   * Graph positions by first surname, as its telling words. Somebody whose surname field
   * nobody could split is under each beginning of it: it may be one surname or two.
   */
  readonly byFirstSurname: ReadonlyMap<string, readonly number[]>
}

/**
 * Read once for a year. Nobody from before the legend cutoff is in it, whatever their
 * dates say, and nobody of a device. The names are read only of whoever passes the rule
 * of the years: in a deep tree that is a small part of it.
 */
export function possibleParents(
  tree: AnnotatedTree,
  generations: Int32Array,
  thisYear: number,
  namesOf: (row: number) => PersonNames
): PossibleParents {
  const { graph, reliability, yearOf } = tree
  const can = new Uint8Array(graph.persons.length)
  const byFirstSurname = new Map<string, number[]>()
  for (const [row, person] of graph.persons.entries()) {
    if (!isRecorded(graph, row) || reliability.get(person.id) === 'legendary') continue
    const { living, gender } = person
    const about: PossibleAncestor = {
      ...{ living, gender, generation: generations[row] },
      year: yearOf(person)?.year ?? null,
    }
    if (!mayHaveLivingDescendant(about, 2, thisYear)) continue
    can[row] = AS_GRANDPARENT | (mayHaveLivingDescendant(about, 1, thisYear) ? AS_PARENT : 0)
    for (const key of firstSurnameKeys(namesOf(row))) {
      const rows = byFirstSurname.get(key)
      if (rows === undefined) byFirstSurname.set(key, [row])
      else rows.push(row)
    }
  }
  return { can, byFirstSurname }
}

/** The texts a first surname is found by: one, or each beginning of a field nobody could split. */
export function firstSurnameKeys({ first, isWhole }: PersonNames): string[] {
  if (first.length === 0) return []
  if (!isWhole) return [first.join(' ')]
  return first.map((_, at) => first.slice(0, at + 1).join(' '))
}
