import type { WrittenPlace } from './written_place'

/** The text that explains why a place is not taken as it was written; `null` when it is. */
export function placeNote(place: WrittenPlace | null): string | null {
  if (place?.locatedIn !== undefined) return 'person.correctedPlace'
  if (!place?.doubtful) return null
  return place.doubtedByKeeper ? 'person.doubtedPlace' : 'person.doubtfulPlace'
}
