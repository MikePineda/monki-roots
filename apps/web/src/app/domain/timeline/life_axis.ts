import type { LifeYears } from './timeline_lives'
import { fromScale, toScale } from './year_scale'

/** Labels on the axis: more would touch each other on a phone with large text. */
const MOST_MARKS = 3
const MARK_YEARS = [10, 25, 50, 100, 200, 250, 500, 1000, 2000]
/** Nearer to an edge than this a label would stick out. */
const EDGE = 0.1

export interface LifeAxis {
  from: number
  to: number
  /** 0 to 1, the past first; `null` outside of the axis. */
  at: (year: number) => number | null
  marks: { at: number; year: number }[]
}

/** The axis all the given lives fit on; `null` when nobody has a year. */
export function lifeAxis(lives: readonly (LifeYears | null)[], untilYear: number): LifeAxis | null {
  const known = lives.filter((life) => life !== null)
  if (known.length === 0) return null
  const start = Math.min(...known.map(({ from }) => toScale(from.year)))
  const end = Math.max(start + 1, ...known.map(({ to }) => toScale(to?.year ?? untilYear)))
  const share = (position: number) => (position - start) / (end - start)

  const marksEvery = (years: number) => {
    const marks: LifeAxis['marks'] = []
    for (let at = Math.ceil(start / years) * years; at <= end; at += years) {
      // Round years, and 1 for the one in between the eras.
      const position = at === 0 ? 1 : at < 0 ? at + 1 : at
      if (share(position) >= EDGE && share(position) <= 1 - EDGE) {
        marks.push({ at: share(position), year: fromScale(position) })
      }
    }
    return marks
  }
  const marks = MARK_YEARS.map(marksEvery).find(({ length }) => length <= MOST_MARKS) ?? []
  return {
    from: fromScale(start),
    to: fromScale(end),
    marks,
    at: (year) => {
      const position = toScale(year)
      return position < start || position > end ? null : share(position)
    },
  }
}
