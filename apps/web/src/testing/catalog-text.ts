import en from '../../public/i18n/en.json'
import es from '../../public/i18n/es.json'
import type { Language } from '../app/domain/language'
import type { NestedPhrase } from '../app/domain/phrase'

/** A phrase as a person reads it, without Angular. A missing key or blank fails the spec. */
export function catalogText(text: string | NestedPhrase, language: Language): string {
  if (typeof text === 'string') return text
  const found = text.key
    .split('.')
    .reduce<unknown>(
      (at, part) => (at as Record<string, unknown> | undefined)?.[part],
      { es, en }[language]
    )
  expect(found, `${language}: ${text.key}`).toBeTypeOf('string')
  return (found as string).replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name: string) => {
    expect(text.params[name], `${text.key}: ${name}`).toBeDefined()
    return catalogText(text.params[name], language)
  })
}
