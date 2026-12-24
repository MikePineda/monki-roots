import { certainCountry, eventPlace, type Person, type TreeGraph } from '@monkiroots/shared'

/** Where on the earth, and in which country of today. */
export interface BirthPoint {
  lat: number
  lng: number
  countryCode: string
}

/**
 * The birth point of a person, or `null`. The only reader of coordinates on the journey: a
 * place whose country is not certain has no point either, so the map never shows somebody
 * whom the counts call "place unknown". It goes through `eventPlace`, so a place out of its
 * time has no point.
 */
export function birthPoint(graph: TreeGraph, { birth }: Person): BirthPoint | null {
  const countryCode = certainCountry(graph, birth)
  const place = countryCode === null ? null : eventPlace(graph, birth)
  if (countryCode === null || !place || place.lat === null || place.lng === null) return null
  return { lat: place.lat, lng: place.lng, countryCode }
}
