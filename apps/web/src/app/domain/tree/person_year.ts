import {
  datedYear,
  estimatedYears,
  type EstimatedYear,
  type LifeEvent,
  type Person,
  type TreeGraph,
} from '@monkiroots/shared'

/**
 * The only place of the web app that takes a year from a person. No page may
 * date somebody living from their family, so `YearOf` has nothing about them.
 * `recordedYear` and `recordedYearOf` read what the snapshot carries, which the server has redacted.
 * `architecture.spec.ts` fails for whoever reads a year in another way.
 */

/** The known or estimated year of a person; `null` for the living and for whom nothing dates. */
export type YearOf = (person: Person) => EstimatedYear | null

export function yearOfTheDeceased(graph: TreeGraph): YearOf {
  const years = estimatedYears(graph)
  return ({ id, living }) => (living ? null : (years.get(id) ?? null))
}

/** The year somebody recorded for an event, never one worked out. */
export function recordedYear(event: LifeEvent | null): number | null {
  return event?.year ?? null
}

/** The recorded birth, else the recorded death; an estimate when it was written as "about". */
export function recordedYearOf(person: Person): EstimatedYear | null {
  return datedYear(person)
}

/** The same, and nothing about the living, also when the snapshot dates them. */
export function recordedYearOfTheDeceased(person: Person): EstimatedYear | null {
  return person.living ? null : recordedYearOf(person)
}
