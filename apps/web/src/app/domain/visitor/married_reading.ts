import { confirmedName } from './confirmed_name'
import { marriedNames } from './married_name'
import { parentSurnames } from './parent_surnames'
import { maySurnamesBeOf } from './surnames_of'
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
  /**
   * At which of the typed words the surname of the husband begins, with its "de":
   * from there on no surname is one of her own. `Infinity` when nobody was found.
   */
  endingFrom: number
}

/**
 * A typed name that ends in "de" and a surname, read as a married name (`marriedNames`),
 * where the tree supports that reading and only there: a living woman whose recorded name
 * and surname the words before the ending are (`confirmedName`), beside a man whose
 * surnames the ending may be. She may be whoever typed it, and he is then her husband and
 * nobody's father here.
 *
 * Without such a couple the ending says nothing: it is read as a part of the name like
 * any other word. A typed name is never read so for a man of the tree, for a woman with
 * nobody of that surname beside her, nor for one whose own surname the tree does not
 * have: "María Elena de la Torre" is far more likely the daughter of "María" and a man
 * called de la Torre than María herself.
 */
export function marriedReading(family: VisitorFamily, words: readonly string[]): MarriedReading {
  const { persons } = family.tree.graph
  const wives = new Map<number, number>()
  const husbands = new Set<number>()
  let endingFrom = Infinity
  for (const { own, husband } of marriedNames(words)) {
    const surnames = husband.split(' ')
    for (const { row, names } of family.livingNamed(own)) {
      if (persons[row].gender !== 'female') continue
      const confirmed = confirmedName(own, names, () => parentSurnames(family, row))
      if (confirmed === null) continue
      const beside = family
        .besideOf(row)
        .filter(
          (other) =>
            persons[other].gender === 'male' &&
            maySurnamesBeOf(surnames, family.namesOf(other), () => parentSurnames(family, other))
        )
      if (beside.length === 0) continue
      // A later ending leaves more of her own name, all of it confirmed: never farther.
      wives.set(row, confirmed.closeness)
      for (const one of beside) husbands.add(one)
      endingFrom = Math.min(endingFrom, own.length)
    }
  }
  return { wives, husbands, endingFrom }
}
