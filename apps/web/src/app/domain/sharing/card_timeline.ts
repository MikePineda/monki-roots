import type { Period } from '../timeline/periods'
import type { TimelineSummary } from '../timeline/timeline_lives'

/** Periods on a card: that of the year in the middle, and as many before as after. */
const PERIODS_SHOWN = 7

/** How many ancestors were alive in a year, and in the periods around it. */
export interface CardTimeline {
  year: number
  alive: number
  /** Length of the periods. */
  periodYears: number
  /** Oldest first. */
  periods: (Period & { total: number })[]
  /** The first or the last year of some life is worked out. */
  hasEstimates: boolean
}

/** `null` when none of them was alive that year. */
export function cardTimeline(
  { periods, periodYears }: TimelineSummary,
  { year, alive, hasEstimates }: Pick<CardTimeline, 'year' | 'alive' | 'hasEstimates'>
): CardTimeline | null {
  const at = periods.findIndex(({ from, to }) => from <= year && year <= to)
  if (alive === 0 || at === -1) return null
  const start = Math.max(
    0,
    Math.min(at - Math.floor(PERIODS_SHOWN / 2), periods.length - PERIODS_SHOWN)
  )
  const shown = periods.slice(start, start + PERIODS_SHOWN)
  return {
    ...{ year, alive, hasEstimates, periodYears },
    periods: shown.map(({ from, to, total }) => ({ from, to, total })),
  }
}
