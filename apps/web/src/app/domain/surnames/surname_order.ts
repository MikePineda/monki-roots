import {
  personIndex,
  surnamesInOrder,
  type GrandparentBranch,
  type KinshipLocale,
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
}

export function surnameOrder(
  tree: AnnotatedTree,
  viewerId: string,
  level: SurnameLevel
): SurnameOrder {
  const { summary, surnames } = surnamesInOrder(tree.graph, viewerId, level)
  return {
    level,
    // 64 at most.
    positions: Number(summary.positions),
    known: Number(summary.known),
    distinct: summary.distinct,
    surnames:
      surnames?.map(({ path, branch, ancestor, surname, recorded, repeats }) => {
        const person =
          ancestor && shownPersonRef(tree.graph.persons[personIndex(tree.graph, ancestor.personId)])
        const gender = path[path.length - 1] === 'father' ? 'male' : 'female'
        return {
          surname,
          missing: surname === null ? missingSurname(person) : null,
          person,
          kinship: ancestorKinship(level, person?.gender ?? gender),
          branch,
          recorded: recorded === surname ? null : recorded,
          isRepeated: repeats !== null,
        }
      }) ?? [],
  }
}
