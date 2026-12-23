import {
  longestLines,
  personIndex,
  type EstimatedYear,
  type GrandparentBranch,
  type LineRanking,
} from '@monkiroots/shared'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { recordedYearOf } from '../tree/person_year'
import type { ViewerPerspective } from '../tree/viewer_perspective'
import { cardCast } from './card_cast'

/** What a card may tell of the longest line through a grandparent. */
export interface CardLine {
  /** `null` for a grandparent who is alive or has no name: the relationship says who it is. */
  through: string | null
  /** Who the line ends with; `null` without a name, and when they are alive. */
  end: string | null
  /** Recorded for that person, never worked out from their family. */
  endYear: EstimatedYear | null
  /** Steps from the viewer up to the end: a distance, not a count of people. */
  generations: number
  /** Somebody on it is legendary. */
  hasLegend: boolean
}

/**
 * `null` without such a line. One that ends with somebody alive is as long as any other,
 * and tells no more of its end than one that ends with a person nobody named or dated.
 */
export function cardLine(
  { graph, reliability, legendCutoffYear }: AnnotatedTree,
  viewer: ViewerPerspective,
  { branch, ranking }: { branch: GrandparentBranch; ranking: LineRanking }
): CardLine | null {
  const lines = longestLines(graph, viewer.viewerId, { ranking, cutoffYear: legendCutoffYear })
  const [line] = lines.byGrandparent[branch]
  if (line === undefined) return null
  const [grandparentId, endId] = [line.personIds[2], line.personIds.at(-1)!]
  const end = graph.persons[personIndex(graph, endId)]
  const { people } = cardCast(graph, viewer, [grandparentId, endId])
  const nameOf = (id: string) => {
    const person = people.get(id)
    return person?.as === 'named' ? person.name : null
  }
  return {
    through: nameOf(grandparentId),
    end: nameOf(endId),
    endYear: recordedYearOf(end),
    generations: line.generations,
    hasLegend: line.personIds.some((id) => reliability.get(id) === 'legendary'),
  }
}
