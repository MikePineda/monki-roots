import type { Language } from '../language'
import { LOCALES } from '../number_text'

/** The name of a country of today, or its code when the browser does not know it. */
export function countryName(code: string, language: Language): string {
  try {
    return new Intl.DisplayNames(LOCALES[language], { type: 'region' }).of(code) ?? code
  } catch {
    return code
  }
}
