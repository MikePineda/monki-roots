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
  // `expect` costs more than reading the phrase, and some specs read a million of them: it
  // is only called to fail.
  if (typeof found !== 'string') {
    return expect.unreachable(`${language}: ${text.key} is not a phrase of the catalog`)
  }
  return found.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name: string) => {
    const param = text.params[name]
    if (param === undefined) expect.unreachable(`${text.key}: ${name} has no value`)
    return catalogText(param, language)
  })
}
