import {
  personIndex,
  surnameKey,
  surnamesInOrder,
  type GrandparentBranch,
  type KinshipLocale,
  type SurnameInOrder,
} from '@monkiroots/shared'
import { ancestorKinship } from '../tree/ancestor_kinship'
import type { AnnotatedTree } from '../tree/annotated_tree'
import type { PersonRef } from '../tree/person_ref'
import { missingSurname, type MissingSurname } from './missing_surname'
import { shownPersonRef } from './shown_person_ref'

/** The levels somebody can choose: from the 2 surnames of the parents to 64. */
export const SURNAME_LEVELS = [1, 2, 3, 4, 5, 6] as const
export type SurnameLevel = (typeof SURNAME_LEVELS)[number]

/** One of "my eight surnames". */
export interface OrderedSurname {
  /** `null` when nobody can say it; `missing` says why. */
  surname: string | null
  /** Asks for its carriers, as in the ranking. `null` without a surname. */
  key: string | null
  missing: MissingSurname | null
  /** The ancestor who carries it, or who would. */
  person: PersonRef | null
  /** What that ancestor is, also when nobody knows who it was. */
  kinship: Record<KinshipLocale, string>
  /** The grandparent they come through; `null` for the parents. */
  branch: GrandparentBranch | null
  /** The whole field of the ancestor, when it says something else than the surname. */
  recorded: string | null
  /** The same surname is before in the list. */
  isRepeated: boolean
}

export interface SurnameOrder {
  level: SurnameLevel
  /** How many surnames that level has: 2, 4, 8… */
  positions: number
  known: number
  distinct: number
  /** In the traditional order: the father's, the mother's, and so on up. Empty when nobody is known there. */
  surnames: OrderedSurname[]
  /**
   * Some place is empty because nobody recorded a person or a surname, which somebody of
   * the family may know. A place outside the tree is not one of those.
   */
  hasGapsToFill: boolean
}

export function surnameOrder(
  tree: AnnotatedTree,
  viewerId: string,
  level: SurnameLevel
): SurnameOrder {
  const { summary, surnames } = surnamesInOrder(tree.graph, viewerId, level)
  const list = surnames?.map((entry) => orderedSurname(tree, level, entry)) ?? []
  return {
    level,
    // 64 at most.
    positions: Number(summary.positions),
    known: Number(summary.known),
    distinct: summary.distinct,
    surnames: list,
    hasGapsToFill:
      list.length === 0
        ? summary.known < summary.positions
        : list.some(({ missing }) => missing !== null && missing !== 'outside'),
  }
}

function orderedSurname(
  tree: AnnotatedTree,
  level: SurnameLevel,
  { path, branch, ancestor, surname, recorded, repeats, outside }: SurnameInOrder
): OrderedSurname {
  const person =
    ancestor && shownPersonRef(tree.graph.persons[personIndex(tree.graph, ancestor.personId)])
  const gender = path[path.length - 1] === 'father' ? 'male' : 'female'
  return {
    surname,
    key: surname === null ? null : surnameKey(surname),
    // Outside the tree there is nobody whom somebody forgot to record.
    missing: surname !== null ? null : outside ? 'outside' : missingSurname(person),
    person,
    kinship: ancestorKinship(level, person?.gender ?? gender),
    branch,
    recorded: recorded === surname ? null : recorded,
    isRepeated: repeats !== null,
  }
}
