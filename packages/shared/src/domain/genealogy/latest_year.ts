import { parseGedcomxDate } from './gedcomx_date.ts'
import { LONGEST_ASSUMED_LIFE } from './lifespan.ts'
import type { LifeEvent } from './tree_graph.ts'
import { isWrittenAsAfter, isWrittenInDoubt } from './written_doubt.ts'

/** How far an "about" may be from the true year. */
export const APPROXIMATE_YEARS = 10

const YEARS = /(?<!\d)\d{3,4}(?!\d)/g

/**
 * The last year in which an event may have happened, so that a doubt about its date is not
 * taken for a certainty; `null` without a year. A range tells its end, "about" allows
 * `APPROXIMATE_YEARS` more, and a date with no end ("after 1480") allows the longest life.
 */
export function latestYear({ year, formal, original }: LifeEvent): number | null {
  if (year === null) return null
  const date = formal === null ? null : parseGedcomxDate(formal)
  if (date === null) return latestWrittenYear(year, original ?? '')
  const margin = date.approximate ? APPROXIMATE_YEARS : 0
  if (date.range === null) return year + margin
  return (date.range.to?.year ?? year + LONGEST_ASSUMED_LIFE) + margin
}

function latestWrittenYear(year: number, text: string): number {
  if (!isWrittenInDoubt(text)) return year
  if (isWrittenAsAfter(text)) return year + LONGEST_ASSUMED_LIFE
  // "Between 1480 and 1520" gives 1480 as its year. Before Christ no land is near its first year.
  const written = year < 0 ? [] : (text.match(YEARS) ?? []).map(Number)
  return Math.max(year, ...written) + APPROXIMATE_YEARS
}
