import { isRecorded, personIndex } from '@monkiroots/shared'
import { isDeviceOnly } from '../tree/device_only_person'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { generationsFromRoot } from './generations_from_root'
import { personNames, type PersonNames } from './person_names'
import { possibleParents, type PossibleParents } from './possible_parents'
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
  /**
   * Whether the tree can be drawn from somebody it does not have (`takesOutsiders`): one
   * that serves a reserved id cannot, and nobody is then offered as a parent.
   */
  readonly takesOutsiders: boolean
  readonly #names = new Map<number, PersonNames>()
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
      if (names.given.length > 0) living.push({ row, names })
    }
    this.living = living
    this.takesOutsiders = takesOutsiders
  }

  /** The words of the names of anybody, read once. */
  namesOf(row: number): PersonNames {
    let names = this.#names.get(row)
    if (names === undefined) {
      const { graph } = this.tree
      this.#names.set(row, (names = personNames(graph, graph.persons[row])))
    }
    return names
  }

  /** Who could have a child or a grandchild alive in that year, by first surname. Kept for the year. */
  possibleParents(thisYear: number): PossibleParents {
    if (this.#parents?.thisYear !== thisYear) {
      this.#generations ??= generationsFromRoot(this.tree.graph, this.root)
      const parents = possibleParents(this.tree, this.#generations, thisYear, (row) =>
        this.namesOf(row)
      )
      this.#parents = { thisYear, parents }
    }
    return this.#parents.parents
  }
}
