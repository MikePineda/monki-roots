import { personIndex, treeStats, type EstimatedYear } from '@monkiroots/shared'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { recordedYearOf } from '../tree/person_year'

/** The tree in numbers. */
export interface CardNumbers {
  /** Every recorded one, alive or not: next to the fan, a smaller number would say how many are alive. */
  ancestors: number
  /** Up to the farthest of those ancestors. */
  generations: number
  /** This and the rest are told by the dead alone. */
  countries: number
  surnames: number
  oldestYear: EstimatedYear | null
}

/** `graph` has nothing recorded about the living any more but their place. */
export function cardNumbers({ graph }: AnnotatedTree, viewerId: string): CardNumbers {
  const stats = treeStats(graph, viewerId)
  const { earliest } = stats
  return {
    ancestors: stats.distinctAncestors,
    generations: stats.deepestGeneration,
    countries: stats.distinctBirthCountries,
    surnames: stats.distinctSurnames,
    oldestYear:
      earliest && recordedYearOf(graph, graph.persons[personIndex(graph, earliest.personId)]),
  }
}
