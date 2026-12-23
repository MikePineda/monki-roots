import { centuryOf, centuryText } from '../century'
import type { Language } from '../language'
import type { Phrase } from '../phrase'
import { yearText } from '../year_text'
import type { Period } from './periods'

/** "Siglo XVII" for a whole century, else its years: "1601–1650", "100–51 a. C.". */
export function periodText(
  { from, to }: Period,
  periodYears: number,
  language: Language
): Phrase | string {
  if (periodYears === 100) {
    return { key: 'timeline.century', params: { century: centuryText(centuryOf(from), language) } }
  }
  return yearsText({ from, to }, language)
}

/** "1601–1650", "100–51 a. C.", "50 a. C.–70": an era that both share is said once. */
export function yearsText({ from, to }: Period, language: Language): string {
  const first = from < 0 && to < 0 ? -from : from
  const text = (year: number) => yearText({ year, isEstimate: false }, language)
  return `${text(first)}–${text(to)}`
}
