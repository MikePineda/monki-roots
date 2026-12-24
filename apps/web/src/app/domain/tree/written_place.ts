import type { WrittenPlace } from '@monkiroots/shared'
import { countryName } from '../fan/country_name'
import type { Language } from '../language'
import type { Phrase } from '../phrase'

export { writtenPlace } from '@monkiroots/shared'
export type { WrittenPlace } from '@monkiroots/shared'

/**
 * "Port Glimmer", "Port Glimmer · lugar dudoso", or "Port Glimmer · ubicado en Georgia por
 * quien cuida este árbol". Nothing when nobody wrote a place.
 */
export function writtenPlacePhrase(
  place: WrittenPlace | null,
  language: Language
): string | Phrase | null {
  if (place === null || place.name === '') return null
  const { name, doubtful, locatedIn } = place
  if (doubtful) return { key: 'place.doubtful', params: { place: name } }
  if (locatedIn === undefined) return name
  const params = { place: name, country: countryName(locatedIn, language) }
  return { key: 'place.corrected', params }
}
