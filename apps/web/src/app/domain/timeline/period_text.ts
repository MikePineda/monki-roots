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
  const last = yearText({ year: to, isEstimate: false }, language)
  // Both are of the same era, and it is said once.
  return `${Math.abs(from)}–${last}`
}
