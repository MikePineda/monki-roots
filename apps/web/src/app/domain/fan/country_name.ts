import type { Language } from '../language'
import { LOCALES } from '../number_text'

/** Asking the browser for the names of a language is slow, and a list asks at every row. */
const NAMES = new Map<Language, Intl.DisplayNames>()

/** The name of a country of today, or its code when the browser does not know it. */
export function countryName(code: string, language: Language): string {
  try {
    const names =
      NAMES.get(language) ?? new Intl.DisplayNames(LOCALES[language], { type: 'region' })
    NAMES.set(language, names)
    return names.of(code) ?? code
  } catch {
    return code
  }
}
