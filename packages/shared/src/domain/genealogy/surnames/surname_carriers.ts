import type { GrandparentBranch } from '../ancestor_paths.ts'
import { compareText } from '../ranked_counts.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { branchNames } from './ancestor_surnames.ts'
import { surnameOf } from './paternal_surname.ts'
import { shownText } from './shown_text.ts'
import { spellingsOf, surnameGroups } from './surname_groups.ts'

const DEFAULT_LIMIT = 50

export interface SurnameCarriersOptions {
  /** Ancestors in the answer. Default 50. */
  limit?: number
  /** Ancestors to skip, for the next page. Default 0. */
  offset?: number
}

export interface SurnameCarrier {
  personId: string
  /** Empty when the tree has no name for them. */
  name: string
  /** As recorded for this person. */
  surname: string
  /** The nearest one, 1 for a parent. */
  generation: number
  /** Grandparents through whom they are reached, by any path; none for a parent. */
  branches: GrandparentBranch[]
}

export interface SurnameCarriers {
  /** The most frequent spelling. */
  surname: string
  key: string
  /** All of them, the most frequent first. */
  spellings: string[]
  /** Ancestors who carry it, whatever the page. */
  total: number
  /** Nearest generation first, then by id. */
  carriers: SurnameCarrier[]
}

/** The viewer's ancestors who carry one surname, by its `key`; `null` when none does. */
export function surnameCarriers(
  graph: TreeGraph,
  viewerId: string,
  key: string,
  { limit = DEFAULT_LIMIT, offset = 0 }: SurnameCarriersOptions = {}
): SurnameCarriers | null {
  const { groups, generationOf, branchesOf } = surnameGroups(graph, viewerId)
  const group = groups.find((one) => one.key === key)
  if (group === undefined) return null
  const { persons } = graph
  const nearestFirst = [...group.carriers].sort(
    (a, b) => generationOf[a] - generationOf[b] || compareText(persons[a].id, persons[b].id)
  )
  const start = Math.max(0, offset)
  const spellings = spellingsOf(graph, group.carriers)
  return {
    surname: spellings[0],
    key,
    spellings,
    total: group.carriers.length,
    carriers: nearestFirst.slice(start, start + Math.max(0, limit)).map((row) => ({
      personId: persons[row].id,
      name: shownText(persons[row].displayName),
      surname: surnameOf(graph, row)!,
      generation: generationOf[row],
      branches: branchNames(branchesOf[row]),
    })),
  }
}
