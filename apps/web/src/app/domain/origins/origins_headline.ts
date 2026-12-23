import type { CountryCount } from '@monkiroots/shared'
import { centuryText } from '../century'
import type { Language } from '../language'
import { numberText } from '../number_text'
import type { NestedPhrase } from '../phrase'
import { pluralKey } from '../plural_key'
import { bornInAll, isGuess } from './origin_counts'

/**
 * How many were born, when and in how many countries. `card.map` has it in the voice of
 * whoever sends it.
 */
export function originsHeadline(
  texts: 'map' | 'card.map',
  { century, countries }: { century: number | null; countries: readonly CountryCount[] },
  language: Language
): NestedPhrase {
  const count = bornInAll(countries)
  const params = { countries: countriesPhrase(countries, language) }
  if (century === null) return counted(`${texts}.born`, count, language, params)
  const then = { century: centuryText(century, language) }
  return count === 0
    ? { key: 'map.nobody', params: then }
    : counted(`${texts}.bornThen`, count, language, { ...params, ...then })
}

/** The certain ones; the guesses when there is nothing else. */
export function countryCountPhrase(
  countries: readonly CountryCount[],
  language: Language
): NestedPhrase {
  const guesses = countries.filter(isGuess).length
  const certain = countries.length - guesses
  return certain === 0
    ? counted('map.guessedCountries', guesses, language)
    : counted('map.countries', certain, language)
}

/** Certain ones, as the cover counts them, and those that are only a guess apart. */
function countriesPhrase(countries: readonly CountryCount[], language: Language): NestedPhrase {
  const guesses = countries.filter(isGuess).length
  const said = countryCountPhrase(countries, language)
  return guesses === 0 || guesses === countries.length
    ? said
    : counted('map.andGuesses', guesses, language, { countries: said })
}

function counted(
  key: string,
  count: number,
  language: Language,
  params: NestedPhrase['params'] = {}
): NestedPhrase {
  return {
    key: pluralKey(key, count, language),
    params: { count: numberText(count, language), ...params },
  }
}
