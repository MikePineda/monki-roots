import type { EstimatedYear, Person } from '@monkiroots/shared'
import { recordedYear, type YearOf } from '../tree/person_year'

/**
 * The year in the middle of the recorded births of a step, never an average: there is no year 0
 * to average over. Without a recorded birth it is the middle of the years worked out for those
 * persons, as an estimate. The living count in neither.
 */
export function typicalYear(persons: readonly Person[], yearOf: YearOf): EstimatedYear | null {
  const recorded = persons.flatMap(({ living, birth }) =>
    living ? [] : (recordedYear(birth) ?? [])
  )
  if (recorded.length > 0) return { year: middle(recorded), isEstimate: false }
  const workedOut = persons.flatMap((person) => yearOf(person)?.year ?? [])
  return workedOut.length > 0 ? { year: middle(workedOut), isEstimate: true } : null
}

/** Of two in the middle, the earlier. */
function middle(years: readonly number[]): number {
  return [...years].sort((a, b) => a - b)[Math.floor((years.length - 1) / 2)]
}
