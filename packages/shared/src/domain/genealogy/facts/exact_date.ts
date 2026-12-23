import { parseGedcomxDate } from '../gedcomx_date.ts'
import type { DatePoint } from '../gedcomx_date.ts'
import { yearsBetween } from '../lifespan.ts'
import type { LifeEvent } from '../tree_graph.ts'

/**
 * The formal date of an event when it is one date and nobody wrote "about". It
 * may lack its day or its month. A date that was only typed is never exact:
 * nothing tells whether its writer had doubts.
 */
export function exactDate(event: LifeEvent | null): DatePoint | null {
  const date = event?.formal ? parseGedcomxDate(event.formal) : null
  if (date === null || date.approximate || date.range !== null) return null
  return { year: date.year, month: date.month, day: date.day }
}

/** Whole years from one date to another. With years alone it can be one too many. */
export function yearsOfAge(birth: DatePoint, on: DatePoint): number {
  const years = yearsBetween(birth.year, on.year)
  return isBeforeBirthday(birth, on) ? years - 1 : years
}

function isBeforeBirthday(birth: DatePoint, on: DatePoint): boolean {
  if (birth.month === null || on.month === null) return false
  if (birth.month !== on.month) return on.month < birth.month
  return birth.day !== null && on.day !== null && on.day < birth.day
}
