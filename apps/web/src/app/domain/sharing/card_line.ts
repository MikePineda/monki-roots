import {
  longestLines,
  personIndex,
  type EstimatedYear,
  type Gender,
  type GrandparentBranch,
  type LineRanking,
} from '@monkiroots/shared'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { recordedYearOf } from '../tree/person_year'
import { nameOnCard } from './card_cast'

/** What a card may tell of the longest line through a grandparent, who is said by what they are. */
export interface CardLine {
  /** Who the line ends with; `null` without a name, and when they are alive. */
  end: string | null
  /** Recorded for that person and credible, never worked out from their family. */
  endYear: EstimatedYear | null
  /** Steps from the viewer up to the end: a distance, not a count of people. */
  generations: number
  /** Somebody on it is legendary. */
  hasLegend: boolean
  /** It picks the word for them. */
  grandparentGender: Gender
}

/**
 * `null` without such a line, and when the dead tell nothing of it: with somebody alive at
 * its end as with somebody whom nobody named or dated.
 */
export function cardLine(
  { graph, reliability, legendCutoffYear }: AnnotatedTree,
  viewerId: string,
  { branch, ranking }: { branch: GrandparentBranch; ranking: LineRanking }
): CardLine | null {
  const lines = longestLines(graph, viewerId, { ranking, cutoffYear: legendCutoffYear })
  const [line] = lines.byGrandparent[branch]
  if (line === undefined) return null
  const endId = line.personIds.at(-1)!
  const end = nameOnCard(graph, endId)
  const endYear = recordedYearOf(graph, graph.persons[personIndex(graph, endId)])
  const hasLegend = line.personIds.some((id) => reliability.get(id) === 'legendary')
  if (end === null && endYear === null && !hasLegend) return null
  const { gender } = graph.persons[personIndex(graph, line.personIds[2])]
  return { end, endYear, generations: line.generations, hasLegend, grandparentGender: gender }
}
