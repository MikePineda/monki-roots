import { certainCountryOfPlace } from '../genealogy/event_country.ts'
import { eventPlace } from '../genealogy/event_place.ts'
import type { Person, TreeGraph } from '../genealogy/tree_graph.ts'

/** Where on the earth, and in which country of today. */
export interface BirthPoint {
  lat: number
  lng: number
  countryCode: string
}

/** What the journey knows of where somebody was born. */
export interface Birthplace {
  /** `null` when it is unknown or only the most likely one. */
  countryCode: string | null
  /** Never without a country: the map shows nobody whom the counts call "place unknown". */
  point: BirthPoint | null
}

/**
 * The only reader of birthplaces on the journey. It goes through `eventPlace`, so a place out
 * of its time has neither country nor point. That judges the date of the birth: ask once for
 * each person, not at every step.
 */
export function birthplaceOf(graph: TreeGraph, { birth }: Person): Birthplace {
  const place = eventPlace(graph, birth)
  const countryCode = certainCountryOfPlace(place)
  if (countryCode === null || !place || place.lat === null || place.lng === null) {
    return { countryCode, point: null }
  }
  return { countryCode, point: { lat: place.lat, lng: place.lng, countryCode } }
}
