import type { Language } from '../language'
import { LOCALES } from '../number_text'

/** Farther than this from today, a day without its year could be of either of two. */
const DAYS_WITHOUT_A_YEAR = 300
const DAY_MS = 24 * 60 * 60 * 1000

/** "28 de enero", "January 28": a day near `now`, on the calendar of this device. */
export function dayText(moment: Date, now: Date, language: Language): string {
  const isNear = Math.abs(moment.getTime() - now.getTime()) < DAYS_WITHOUT_A_YEAR * DAY_MS
  return new Intl.DateTimeFormat(LOCALES[language], {
    ...{ day: 'numeric', month: 'long' },
    ...(isNear ? {} : { year: 'numeric' }),
  }).format(moment)
}

export function isSameDay(one: Date, other: Date): boolean {
  return one.toDateString() === other.toDateString()
}
