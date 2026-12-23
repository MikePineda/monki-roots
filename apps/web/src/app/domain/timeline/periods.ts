import { fromScale, toScale } from './year_scale'

/** A stretch of the timeline, both signed years included. */
export interface Period {
  from: number
  to: number
}

/** Above this many half-centuries the timeline counts in centuries. */
const MOST_HALF_CENTURIES = 20
export const MOST_PERIODS = 40

/**
 * Half-centuries, centuries for a tree of more than a thousand years, and
 * longer stretches when even those would be too many. They begin where a
 * century does: 1601 to 1650, and 50 to 1 BCE.
 */
export function periodYears(from: number, to: number): number {
  const count = (years: number) => index(to, years) - index(from, years) + 1
  if (count(50) <= MOST_HALF_CENTURIES) return 50
  let years = 100
  while (count(years) > MOST_PERIODS) years *= 2
  return years
}

/** Oldest first. Whole ones, but the last ends with the timeline. */
export function periodsBetween(from: number, to: number, years: number): Period[] {
  const first = index(from, years)
  return Array.from({ length: index(to, years) - first + 1 }, (_, at) => {
    const start = (first + at) * years + 1
    return { from: fromScale(start), to: fromScale(Math.min(start + years - 1, toScale(to))) }
  })
}

/** Which of the periods that begin with the one of `from` a year falls in. */
export function periodIndex(from: number, year: number, years: number): number {
  return index(year, years) - index(from, years)
}

/** The year in the middle of the part of a period that the timeline covers. */
export function middleYear(period: Period, range: Period): number {
  const from = Math.max(toScale(period.from), toScale(range.from))
  const to = Math.min(toScale(period.to), toScale(range.to))
  return fromScale(Math.floor((from + to) / 2))
}

function index(year: number, years: number): number {
  return Math.floor((toScale(year) - 1) / years)
}
