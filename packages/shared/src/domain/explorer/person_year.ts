import { estimatedYears } from '../genealogy/estimated_year.ts'
import type { EstimatedYear } from '../genealogy/estimated_year.ts'
import { datedYear } from '../genealogy/facts/dated_year.ts'
import { credibleEventYear } from '../genealogy/recorded_credible_year.ts'
import { personIndex } from '../genealogy/tree_graph.ts'
import type { LifeEvent, Person, TreeGraph } from '../genealogy/tree_graph.ts'

/**
 * The only place of the app that takes a year from a person. No page and no tool may
 * date somebody living from their family, so `YearOf` has nothing about them.
 * `recordedYear` and `recordedYearOf` read what the snapshot carries, which the server has redacted.
 * `person_year_rule` fails for whoever reads a year in another way.
 */

/** The known or estimated year of a person; `null` for the living and for whom nothing dates. */
export type YearOf = (person: Person) => EstimatedYear | null

export function yearOfTheDeceased(graph: TreeGraph): YearOf {
  const years = estimatedYears(graph)
  return ({ id, living }) => (living ? null : (years.get(id) ?? null))
}

/** The year somebody recorded for an event, as written: to show the event, and nothing else. */
export function recordedYear(event: LifeEvent | null): number | null {
  return event?.year ?? null
}

/** The recorded year of an event when it can be true: to count, to order and to compare. */
export function credibleYearOf(
  graph: TreeGraph,
  person: Person,
  event: 'birth' | 'death'
): number | null {
  return credibleEventYear(graph, personIndex(graph, person.id), event)
}

/**
 * The recorded birth, else the recorded death, of those that can be true; an estimate when
 * it was written as "about".
 */
export function recordedYearOf(graph: TreeGraph, person: Person): EstimatedYear | null {
  return datedYear(graph, personIndex(graph, person.id))
}
