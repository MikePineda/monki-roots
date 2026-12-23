import { placeCountry } from '@monkiroots/shared'
import type { Place, PlaceCountry } from '@monkiroots/shared'

/** What a file tells about a place. The rest is worked out from it. */
export type WrittenPlace = Pick<Place, 'id' | 'name' | 'standardName' | 'lat' | 'lng'>

/** The place with its country of today and how well it is known. */
export function locatedPlace(place: WrittenPlace): Place {
  const { id, name, standardName, lat, lng } = place
  const { countryCode, precision, approximate } = countryOf(place)
  return { id, name, standardName, lat, lng, countryCode, precision, approximate }
}

export function countryOf(place: WrittenPlace): PlaceCountry {
  const { lat, lng } = place
  return placeCountry(decidingText(place), lat === null || lng === null ? null : { lat, lng })
}

/** The standardised text when there is one, else what somebody typed. */
export function decidingText({ name, standardName }: WrittenPlace): string {
  return standardName ?? name
}
