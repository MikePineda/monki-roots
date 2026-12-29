import { marriedName } from './married_name'
import { nameCloseness } from './name_closeness'
import { parentSurnames } from './parent_surnames'
import { firstSurnameKeys } from './possible_parents'
import type { VisitorFamily } from './visitor_family'

/** Whom of a tree a typed name points at when it is read as a married one. */
export interface MarriedReading {
  /**
   * The living women whose own name the words before the ending are, by graph position,
   * with how near that name is to theirs (`nameCloseness`).
   */
  wives: ReadonlyMap<number, number>
  /** The men the tree has beside them who carry the surname of the ending. */
  husbands: ReadonlySet<number>
}

const NOBODY: MarriedReading = { wives: new Map(), husbands: new Set() }

/**
 * A typed name that ends in "de" and a surname, read as a married name (`marriedName`),
 * where the tree supports that reading and only there: a living woman whose name the
 * words before the ending are, recorded beside a man whose first surname the ending is.
 * She may be whoever typed it, and he is then her husband and nobody's father here.
 *
 * Without such a couple the ending says nothing: it is read as a part of the name like
 * any other word. A typed name is never read so for a man of the tree, nor for a woman
 * with nobody of that surname beside her.
 */
export function marriedReading(family: VisitorFamily, words: readonly string[]): MarriedReading {
  const married = marriedName(words)
  if (married === null) return NOBODY
  const { persons } = family.tree.graph
  const wives = new Map<number, number>()
  const husbands = new Set<number>()
  for (const { row, names } of family.livingNamed(married.own)) {
    if (persons[row].gender !== 'female') continue
    const beside = family
      .besideOf(row)
      .filter(
        (other) =>
          persons[other].gender === 'male' &&
          firstSurnameKeys(family.namesOf(other)).includes(married.husband)
      )
    if (beside.length === 0) continue
    const closeness = nameCloseness(married.own, names, () => parentSurnames(family, row))
    if (closeness === null) continue
    wives.set(row, closeness)
    for (const husband of beside) husbands.add(husband)
  }
  return wives.size === 0 ? NOBODY : { wives, husbands }
}
