import type { Period } from './periods'
import { fromScale, toScale } from './year_scale'

/** Far enough to need a tree, near enough to know the names. */
const YEARS_AGO = 100

/** The year the timeline opens at: a hundred years ago, or its first one. */
export function startingYear(range: Period): number {
  return withinRange(fromScale(toScale(range.to) - YEARS_AGO), range)
}

/** The nearest year the timeline covers. */
export function withinRange(year: number, { from, to }: Period): number {
  return Math.min(to, Math.max(from, year))
}
