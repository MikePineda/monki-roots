import {
  ASSUMED_LIFE_YEARS,
  yearsBefore,
  type EstimatedYear,
  type Person,
} from '@monkiroots/shared'
import { recordedYear } from '../tree/person_year'

/**
 * The year in the middle of the recorded births of a step, never an average: there is no year 0
 * to average over. Without a recorded birth it is an estimate: the middle of the births worked
 * out from the recorded deaths, as long before them as on the timeline. The living count in
 * neither, and the dead without a date do not either: a year worked out from their children
 * would tell them from the living.
 */
export function typicalYear(persons: readonly Person[]): EstimatedYear | null {
  const dead = persons.filter(({ living }) => !living)
  const born = dead.flatMap(({ birth }) => recordedYear(birth) ?? [])
  if (born.length > 0) return { year: middle(born), isEstimate: false }
  const died = dead.flatMap(({ death }) => recordedYear(death) ?? [])
  if (died.length === 0) return null
  return { year: yearsBefore(middle(died), ASSUMED_LIFE_YEARS), isEstimate: true }
}

/** Of two in the middle, the earlier. */
function middle(years: readonly number[]): number {
  return [...years].sort((a, b) => a - b)[Math.floor((years.length - 1) / 2)]
}
