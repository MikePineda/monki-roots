import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { LANGUAGES } from '../../domain/language'
import { appSources } from '../../../testing/app-sources'

interface Catalog {
  [key: string]: string | Catalog
}

const folder = join(process.cwd(), 'public/i18n')

function flatten(catalog: Catalog, prefix = ''): [string, string][] {
  return Object.entries(catalog).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[prefix + key, value] as [string, string]]
      : flatten(value, `${prefix}${key}.`)
  )
}

const catalogs = LANGUAGES.map((language) => ({
  language,
  texts: new Map(
    flatten(JSON.parse(readFileSync(join(folder, `${language}.json`), 'utf8')) as Catalog)
  ),
}))

/** `{{name}}` parameters of a text. */
const parameters = (text = '') => [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort()

describe('translation catalogs', () => {
  it('test_there_is_one_catalog_per_language', () => {
    expect(readdirSync(folder).sort()).toEqual(LANGUAGES.map((l) => `${l}.json`).sort())
  })

  it('test_every_translation_key_exists_in_both_languages', () => {
    const everyKey = new Set(catalogs.flatMap(({ texts }) => [...texts.keys()]))
    const missing = catalogs.flatMap(({ language, texts }) =>
      [...everyKey].filter((key) => !texts.get(key)?.trim()).map((key) => `${language}: ${key}`)
    )

    expect(everyKey.size).toBeGreaterThan(0)
    expect(missing).toEqual([])
  })

  it('test_every_translation_uses_the_same_parameters_in_both_languages', () => {
    const [reference, ...others] = catalogs
    for (const { language, texts } of others) {
      for (const [key, text] of reference.texts) {
        expect(parameters(texts.get(key)), `${language}: ${key}`).toEqual(parameters(text))
      }
    }
  })

  it('test_every_blank_is_one_the_transpiler_fills', () => {
    for (const { language, texts } of catalogs) {
      for (const [key, text] of texts) {
        const braces = text.match(/[{}]/g)?.length ?? 0
        expect(braces, `${language}: ${key}`).toBe(4 * parameters(text).length)
      }
    }
  })

  it('test_english_writes_the_years_before_the_common_era_in_one_way', () => {
    const { texts } = catalogs.find(({ language }) => language === 'en')!
    const others = [...texts].filter(([, text]) => /\bB\.?C\b(?!\.?E)/.test(text))

    expect(others.map(([key]) => key)).toEqual([])
  })

  it('test_every_key_the_app_uses_is_in_the_catalogs', () => {
    const used = appSources().flatMap(({ text }) =>
      [...text.matchAll(/'([a-z]\w*(?:\.\w+)+)'\s*\|\s*transloco/g)].map((match) => match[1])
    )

    expect(used.length).toBeGreaterThan(0)
    expect(used.filter((key) => !catalogs[0].texts.has(key))).toEqual([])
  })
})
