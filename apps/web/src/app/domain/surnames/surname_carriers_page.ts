import { ancestorSurnames, surnameCarriers, type GrandparentBranch } from '@monkiroots/shared'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { SURNAME_PAGE } from './surname_page_size'
import { surnamePerson, type SurnamePerson } from './surname_person'

export interface SurnameCarrierView extends SurnamePerson {
  /** As recorded for this person. */
  surname: string
  /** The grandparent they are reached through, when there is only one. */
  branch: GrandparentBranch | null
}

/** Some of the ancestors who carry a surname, nearest generation first. */
export interface SurnameCarriersPage {
  surname: string
  key: string
  /** Every spelling, the most frequent first. */
  spellings: string[]
  /** Persons in the whole list. */
  total: number
  /** 1 for the most common of all; surnames of as many persons share it. */
  rank: number
  /** Its longest thread from father to child, in persons. */
  longestThread: number
  rows: SurnameCarrierView[]
}

/** `page` counts from 0; one past the end is empty. `null` when no ancestor of the viewer has it. */
export function surnameCarriersPage(
  tree: AnnotatedTree,
  viewerId: string,
  key: string,
  page: number
): SurnameCarriersPage | null {
  const found = surnameCarriers(tree.graph, viewerId, key, {
    limit: SURNAME_PAGE,
    offset: page * SURNAME_PAGE,
  })
  if (found === null) return null
  const { surname, spellings, total, carriers } = found
  // All of them: a surname says neither of the two on its own.
  const ranking = ancestorSurnames(tree.graph, viewerId, {
    limit: Number.MAX_SAFE_INTEGER,
  }).surnames
  return {
    ...{ surname, key, spellings, total },
    rank: 1 + ranking.filter(({ ancestors }) => ancestors > total).length,
    longestThread: ranking.find((one) => one.key === found.key)?.longestThread.generations ?? 1,
    rows: carriers.map(({ personId, generation, branches, surname: own }) => ({
      ...surnamePerson(tree, personId, generation),
      surname: own,
      branch: branches.length === 1 ? branches[0] : null,
    })),
  }
}
