import { foldText } from '../folded_text.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { shownText } from './shown_text.ts'
import { spellingsOf, surnameGroups } from './surname_groups.ts'

const DEFAULT_LIMIT = 20

export interface FoundSurname {
  /** The most frequent spelling. */
  surname: string
  key: string
  ancestors: number
  nearestGeneration: number
}

export interface FoundSurnames {
  /** How many match, of which `surnames` has the first ones. */
  total: number
  surnames: FoundSurname[]
}

/**
 * The surnames of the viewer's ancestors that contain a text, whatever its case
 * and accents: those that start with it first, and then as in
 * `ancestorSurnames`. The text is data: no sign in it means anything else.
 */
export function findSurname(
  graph: TreeGraph,
  viewerId: string,
  text: string,
  limit: number = DEFAULT_LIMIT
): FoundSurnames {
  const { groups } = surnameGroups(graph, viewerId)
  const wanted = foldText(shownText(text))
  if (wanted === '') return { total: 0, surnames: [] }
  const starting = groups.filter(({ key }) => key.startsWith(wanted))
  const containing = groups.filter(({ key }) => !key.startsWith(wanted) && key.includes(wanted))
  const found = [...starting, ...containing]
  return {
    total: found.length,
    surnames: found.slice(0, Math.max(0, limit)).map(({ key, carriers, nearestGeneration }) => ({
      surname: spellingsOf(graph, carriers)[0],
      key,
      ancestors: carriers.length,
      nearestGeneration,
    })),
  }
}
