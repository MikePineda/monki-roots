import { isRecorded, personIndex } from '@monkiroots/shared'
import { isDeviceOnly } from '../tree/device_only_person'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { generationsFromRoot } from './generations_from_root'
import { namesakesAmong, type Namesakes } from './namesakes'
import { personNames, type PersonNames } from './person_names'
import { possibleParents, type PossibleParents } from './possible_parents'
import { childRows, rowsBeside } from './rows_beside'
import { sideMembers } from './side_members'

/** Somebody living whom a typed name may be, with the words of their names. */
export interface NamedLiving {
  row: number
  names: PersonNames
}

/**
 * What the questions of a first visit need of a tree, read once and kept by the worker:
 * who is on which side of the root, the words of the names of the living, and who could
 * be the parent of somebody alive. Nothing in it depends on who looks at the tree. It is
 * made from the tree as it is served: nobody of a device is in it.
 */
export class VisitorFamily {
  readonly root: number
  /** `sideMembers`, by graph position. */
  readonly sides: Uint8Array
  /** Every living person the tree names; empty under a policy that hides their names. */
  readonly living: readonly NamedLiving[]
  readonly #livingByGiven = new Map<string, NamedLiving[]>()
  readonly #namesakes = new Map<string, readonly Namesakes[]>()
  /**
   * Whether the tree can be drawn from somebody it does not have (`takesOutsiders`): one
   * that serves a reserved id cannot, and nobody is then offered as a parent.
   */
  readonly takesOutsiders: boolean
  readonly #names: (PersonNames | undefined)[] = []
  readonly #nameKeys: (string | undefined)[] = []
  readonly #beside: (readonly number[] | undefined)[] = []
  readonly #madeBy: (readonly number[] | undefined)[] = []
  #namesakesIn: PossibleParents | null = null
  #generations: Int32Array | null = null
  #parents: { thisYear: number; parents: PossibleParents } | null = null

  /** Throws `UnknownPersonError` for a root the tree does not have. */
  constructor(
    readonly tree: AnnotatedTree,
    rootId: string
  ) {
    const { graph } = tree
    this.root = personIndex(graph, rootId)
    this.sides = sideMembers(graph, this.root)
    const living: NamedLiving[] = []
    let takesOutsiders = true
    for (const [row, person] of graph.persons.entries()) {
      if (isDeviceOnly(person.id)) takesOutsiders = false
      if (!person.living || !isRecorded(graph, row)) continue
      const names = this.namesOf(row)
      if (names.given.length === 0) continue
      living.push({ row, names })
      const namesakes = this.#livingByGiven.get(names.given[0])
      if (namesakes === undefined) this.#livingByGiven.set(names.given[0], [living.at(-1)!])
      else namesakes.push(living.at(-1)!)
    }
    this.living = living
    this.takesOutsiders = takesOutsiders
  }

  /** The words of the names of anybody, read once. */
  namesOf(row: number): PersonNames {
    const { graph } = this.tree
    return (this.#names[row] ??= personNames(graph, graph.persons[row]))
  }

  /**
   * The given names and the surnames of anybody as one text: the same for two namesakes
   * and for nobody else, empty for somebody the tree does not name. Read once.
   */
  nameKeyOf(row: number): string {
    return (this.#nameKeys[row] ??= nameKey(this.namesOf(row)))
  }

  /**
   * The living whose first given name is one of these words: everybody a typed name may be
   * is among them, since no given name may be left out. Found by the word, so that a name
   * is not compared with a whole family at each letter that is typed.
   */
  livingNamed(words: readonly string[]): NamedLiving[] {
    return [...new Set(words)].flatMap((word) => this.#livingByGiven.get(word) ?? [])
  }

  /**
   * The same living persons by the name they share (`namesakesAmong`). Read once for a
   * given name, and again when a year has passed and others could be parents.
   */
  namesakesNamed(words: readonly string[], possible: PossibleParents): Namesakes[] {
    if (this.#namesakesIn !== possible) this.#namesakes.clear()
    this.#namesakesIn = possible
    return [...new Set(words)].flatMap((word) => {
      const living = this.#livingByGiven.get(word)
      if (living === undefined) return []
      let known = this.#namesakes.get(word)
      if (known === undefined) {
        this.#namesakes.set(word, (known = namesakesAmong(this, possible, living)))
      }
      return known
    })
  }

  /** Whoever the tree has beside somebody (`rowsBeside`), read once. */
  besideOf(row: number): readonly number[] {
    return (this.#beside[row] ??= rowsBeside(this.tree.graph, row))
  }

  /**
   * The family that somebody made: whoever is beside them, their children and their
   * grandchildren, each once. Read once.
   */
  madeBy(row: number): readonly number[] {
    return (this.#madeBy[row] ??= this.#readMadeBy(row))
  }

  #readMadeBy(row: number): number[] {
    const { graph } = this.tree
    const children = childRows(graph, row)
    const grandchildren = children.flatMap((child) => childRows(graph, child))
    return [...new Set([...this.besideOf(row), ...children, ...grandchildren])]
  }

  /** `generationsFromRoot`, by graph position. Read once. */
  get generations(): Int32Array {
    return (this.#generations ??= generationsFromRoot(this.tree.graph, this.root))
  }

  /** Who could have an adult child or grandchild alive in that year, by first surname. Kept for the year. */
  possibleParents(thisYear: number): PossibleParents {
    if (this.#parents?.thisYear !== thisYear) {
      const parents = possibleParents(this.tree, this.generations, thisYear, (row) =>
        this.namesOf(row)
      )
      this.#parents = { thisYear, parents }
    }
    return this.#parents.parents
  }
}

/** Where the first surname ends does not count: two records may split the same surnames differently. */
function nameKey({ given, first, second }: PersonNames): string {
  const words = [given, [...first, ...second]].map((part) => part.join(' '))
  return words.every((part) => part === '') ? '' : words.join('|')
}
