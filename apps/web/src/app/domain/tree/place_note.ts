import type { LifeEventView } from './life_event_view'

/**
 * The text that explains why the place of an event is not taken as it was written; `null`
 * when it is. Without a year it is the family that tells, so the note does not blame the year.
 */
export function placeNote(
  event: Pick<LifeEventView, 'year' | 'writtenPlace'> | null
): string | null {
  const place = event?.writtenPlace
  if (place?.locatedIn !== undefined) return 'person.correctedPlace'
  if (!place?.doubtful) return null
  if (place.doubtedByKeeper) return 'person.doubtedPlace'
  return event!.year === null ? 'person.doubtfulUndatedPlace' : 'person.doubtfulPlace'
}
