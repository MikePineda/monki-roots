import { parseGedcomxDate, type EstimatedYear, type LifeEvent } from '@monkiroots/shared'

/** The year of one event; an estimate when somebody wrote "about". */
export function eventYear(event: LifeEvent | null): EstimatedYear | null {
  if (event === null || event.year === null) return null
  const formal = event.formal === null ? null : parseGedcomxDate(event.formal)
  return { year: event.year, isEstimate: formal?.approximate ?? false }
}
