import type { EstimatedYear } from '@monkiroots/shared'
import type { Language } from './language'

const BEFORE_COMMON_ERA: Record<Language, string> = { es: 'a.\u00a0C.', en: 'BCE' }

/** "1712", "50 a. C.", "50 BCE", "c. 1650": spaces never break, so a year stays whole. */
export function yearText({ year, isEstimate }: EstimatedYear, language: Language): string {
  const text = year < 0 ? `${-year}\u00a0${BEFORE_COMMON_ERA[language]}` : String(year)
  return isEstimate ? `c.\u00a0${text}` : text
}
