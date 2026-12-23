import { ancestorGenerations, personIndex, treeStats, type EstimatedYear } from '@monkiroots/shared'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { recordedYearOf } from '../tree/person_year'

/** The tree in numbers, of the dead alone. */
export interface CardNumbers {
  ancestors: number
  /** Up to the farthest of those ancestors. */
  generations: number
  countries: number
  surnames: number
  oldestYear: EstimatedYear | null
}

/** `graph` has nothing recorded about the living any more, so only people are left to count. */
export function cardNumbers({ graph }: AnnotatedTree, viewerId: string): CardNumbers {
  const { distinctBirthCountries, distinctSurnames, earliest } = treeStats(graph, viewerId)
  const personOf = (id: string) => graph.persons[personIndex(graph, id)]
  const dead = [...ancestorGenerations(graph, viewerId)].filter(
    ([id]) => id !== viewerId && !personOf(id).living
  )
  return {
    ancestors: dead.length,
    generations: dead.reduce((most, [, { max }]) => Math.max(most, max), 0),
    countries: distinctBirthCountries,
    surnames: distinctSurnames,
    oldestYear: earliest && recordedYearOf(personOf(earliest.personId)),
  }
}
