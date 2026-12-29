import type { PersonNames } from './person_names'
import type { PossibleParents } from './possible_parents'
import type { NamedLiving, VisitorFamily } from './visitor_family'

/** What tells of a relative whether a child of theirs could have a name. */
export interface KindOfRelative {
  /** The first surname of their record. */
  first: readonly string[]
  /** Beside the namesake: the other parent of a child of the two. */
  isPartner: boolean
  /** Of such a child they would be the father, and the namesake the mother. */
  isFather: boolean
}

/**
 * The family that each of some namesakes made (`madeBy`), as numbers side by side. Only
 * who could be a parent or a grandparent of somebody alive is in it: nobody else is ever
 * offered, and in an old family they are most of the names there are to read.
 */
export interface FamiliesMade {
  /** Graph positions: the relatives of the first namesake, then those of the next. */
  relatives: Int32Array
  /** Where in `relatives` those of each namesake begin, and where the last ones end. */
  from: Int32Array
  /** Of each of `relatives`, which of `kinds` they are. */
  kindOf: Int32Array
  kinds: readonly KindOfRelative[]
  /** Which of `kinds` have a surname that begins with a word: thousands of others need no look. */
  kindsByWord: ReadonlyMap<string, readonly number[]>
}

/**
 * The living of whom the tree says the same name. A name with thousands of namesakes is
 * compared once, and so is each kind of relative whose surname was typed; of the
 * thousands only numbers are read.
 */
export class Namesakes {
  /** Graph positions. */
  readonly rows: number[] = []
  #made: FamiliesMade | null = null

  constructor(
    private readonly family: VisitorFamily,
    private readonly possible: PossibleParents,
    readonly names: PersonNames
  ) {}

  /** Read once, and only when somebody types a name that may be theirs. */
  get made(): FamiliesMade {
    return (this.#made ??= familiesMade(this.family, this.possible, this.rows))
  }
}

/** These living persons by the name they share, in the order in which each name comes. */
export function namesakesAmong(
  family: VisitorFamily,
  possible: PossibleParents,
  living: readonly NamedLiving[]
): Namesakes[] {
  const groups = new Map<string, Namesakes>()
  for (const { row, names } of living) {
    // Where a record is split counts here, so the parts stay apart.
    const parts = [names.given, names.first, names.second].map((words) => words.join(' '))
    const key = `${parts.join('|')}|${names.isWhole}`
    let group = groups.get(key)
    if (group === undefined) groups.set(key, (group = new Namesakes(family, possible, names)))
    group.rows.push(row)
  }
  return [...groups.values()]
}

function familiesMade(
  family: VisitorFamily,
  { can }: PossibleParents,
  rows: readonly number[]
): FamiliesMade {
  const { persons } = family.tree.graph
  const [relatives, kindOf, from]: number[][] = [[], [], [0]]
  const kinds: KindOfRelative[] = []
  const known = new Map<string, number>()
  const kindsByWord = new Map<string, number[]>()
  for (const row of rows) {
    const partners = family.besideOf(row)
    for (const relative of family.madeBy(row)) {
      if (can[relative] === 0) continue
      const { first } = family.namesOf(relative)
      const isPartner = partners.includes(relative)
      const isFather = persons[relative].gender === 'male' || persons[row].gender === 'female'
      const key = `${first.join(' ')}|${isPartner}|${isFather}`
      let kind = known.get(key)
      if (kind === undefined) {
        kind = kinds.push({ first, isPartner, isFather }) - 1
        known.set(key, kind)
        const word = first.length === 0 ? '' : first[0]
        const alike = kindsByWord.get(word)
        if (alike === undefined) kindsByWord.set(word, [kind])
        else alike.push(kind)
      }
      relatives.push(relative)
      kindOf.push(kind)
    }
    from.push(relatives.length)
  }
  return {
    ...{ relatives: Int32Array.from(relatives), from: Int32Array.from(from) },
    ...{ kindOf: Int32Array.from(kindOf), kinds, kindsByWord },
  }
}
