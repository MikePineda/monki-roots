import { placeCountry } from '@monkiroots/shared'
import type { Place } from '@monkiroots/shared'

/** What a file tells about a place. The rest is worked out from it. */
export type WrittenPlace = Pick<Place, 'id' | 'name' | 'lat' | 'lng'>

/** The place with its country of today and how well it is known. */
export function locatedPlace({ id, name, lat, lng }: WrittenPlace): Place {
  const { countryCode, precision, approximate } = placeCountry(name, coordinatesOf({ lat, lng }))
  return { id, name, lat, lng, countryCode, precision, approximate }
}

export function coordinatesOf({ lat, lng }: Pick<Place, 'lat' | 'lng'>) {
  return lat === null || lng === null ? null : { lat, lng }
}
