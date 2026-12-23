import type { Period } from '../timeline/periods'
import type { TimelineSummary } from '../timeline/timeline_lives'
import { toScale } from '../timeline/year_scale'

/** Periods on a card: that of the year in the middle, and as many before as after. */
const PERIODS_SHOWN = 7
/** Nobody has lived longer, so farther back everybody is dead. */
const LONGEST_LIFE = 125

/** How many of the dead were alive in a year, and in the periods around it. */
export interface CardTimeline {
  year: number
  alive: number
  /** Length of the periods. */
  periodYears: number
  /** Oldest first. */
  periods: (Period & { total: number })[]
  /**
   * Somebody who is alive could have been then too, in one of these periods: the page may
   * count more. It follows from the calendar alone, never from who is alive in this tree.
   */
  isRecent: boolean
}

/** `summary` and `alive` count the dead alone. `null` when none of them was alive that year. */
export function cardTimeline(
  { periods, periodYears }: TimelineSummary,
  { year, alive, untilYear }: { year: number; alive: number; untilYear: number }
): CardTimeline | null {
  const at = periods.findIndex(({ from, to }) => from <= year && year <= to)
  if (alive === 0 || at === -1) return null
  const start = Math.max(
    0,
    Math.min(at - Math.floor(PERIODS_SHOWN / 2), periods.length - PERIODS_SHOWN)
  )
  const shown = periods.slice(start, start + PERIODS_SHOWN)
  return {
    ...{ year, alive, periodYears },
    periods: shown.map(({ from, to, total }) => ({ from, to, total })),
    isRecent: toScale(untilYear) - toScale(shown.at(-1)!.to) < LONGEST_LIFE,
  }
}
