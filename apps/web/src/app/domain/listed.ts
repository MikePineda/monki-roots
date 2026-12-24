import type { Language } from './language'
import { LOCALES } from './number_text'

/** "España, Francia e Italia": things in a row, as each language joins them. */
export function listed(items: readonly string[], language: Language): string {
  return new Intl.ListFormat(LOCALES[language], { type: 'conjunction' }).format(items)
}
