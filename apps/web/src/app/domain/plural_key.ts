import type { Language } from './language'
import { LOCALES } from './number_text'

/** The catalog key for a count: `cover.surnames` gives `cover.surnames.one` or `.other`. */
export function pluralKey(key: string, count: number, language: Language): string {
  // Spanish also has "many", for whole millions; no text here needs it.
  const isOne = new Intl.PluralRules(LOCALES[language]).select(count) === 'one'
  return `${key}.${isOne ? 'one' : 'other'}`
}
