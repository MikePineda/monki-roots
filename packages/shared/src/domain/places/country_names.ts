import { COUNTRY_ALTERNATIVE_NAMES } from './country_alternative_names.ts'
import { COUNTRY_CODES } from './country_codes.ts'
import { namesIn } from './name_table.ts'
import { foldPlaceName } from './place_name_folding.ts'

/** The languages a family tree of Europe and the Americas is usually typed in. */
export const COUNTRY_NAME_LANGUAGES = ['es', 'en', 'fr', 'de', 'pt', 'it', 'nl'] as const

const LATIN_ONLY = /^(?:\p{Script=Latin}|\P{L})+$/u

const namers = new Map<string, Intl.DisplayNames | null>()

/** `null` when the runtime does not know the language, instead of its default one. */
function namerIn(language: string): Intl.DisplayNames | null {
  let namer = namers.get(language)
  if (namer === undefined) {
    const isKnown = Intl.DisplayNames.supportedLocalesOf([language]).length > 0
    namer = isKnown ? new Intl.DisplayNames([language], { type: 'region', fallback: 'none' }) : null
    namers.set(language, namer)
  }
  return namer
}

export function countryNameIn(language: string, countryCode: string): string | null {
  return namerIn(language)?.of(countryCode) ?? null
}

/** The name in the main language of the country, when it is written in Latin letters. */
export function nativeCountryName(countryCode: string): string | null {
  const { language } = new Intl.Locale(`und-${countryCode}`).maximize()
  const name = countryNameIn(language, countryCode)
  return name !== null && LATIN_ONLY.test(name) ? name : null
}

/** Every name of every country, folded. A name may come more than once. */
export function countryNameEntries(): { name: string; countryCode: string }[] {
  const official = COUNTRY_CODES.flatMap((countryCode) =>
    [
      ...COUNTRY_NAME_LANGUAGES.map((language) => countryNameIn(language, countryCode)),
      nativeCountryName(countryCode),
    ]
      .filter((name) => name !== null)
      .map((name) => ({ name: foldPlaceName(name), countryCode }))
  )
  return [...official, ...namesIn(COUNTRY_ALTERNATIVE_NAMES)]
}

/** Folded name → code. */
export const COUNTRY_NAMES: ReadonlyMap<string, string> = new Map(
  countryNameEntries().map(({ name, countryCode }) => [name, countryCode])
)
