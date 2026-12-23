import type { Language } from './language'

/** Mexican Spanish groups thousands as "1,284"; plain `es` would write "1284". */
export const LOCALES: Record<Language, string> = { es: 'es-MX', en: 'en' }

export function numberText(value: number | bigint, language: Language): string {
  return new Intl.NumberFormat(LOCALES[language]).format(value)
}
