import { placeStanding } from '@monkiroots/shared'
import type { TreeData } from '@monkiroots/shared'
import { correctPlaces } from '#domain/place_corrections/correct_places'
import { CorrectionIndex } from '#domain/place_corrections/correction_index'
import type { PlaceCorrection } from '#domain/place_corrections/place_correction'

/** What the corrections of a tree do to its import. Counts only, safe to print. */
export interface CorrectionReport {
  corrections: number
  /** Places of the import that some correction names. */
  matchedPlaces: number
  /** Births, deaths and marriages, by how they are shown. */
  events: { country: number; doubtful: number; vouched: number }
  /** Corrections of a place that the import does not have. */
  withoutPlace: number
  /** Corrections of a place that is there, but with no event in their centuries. */
  withoutEvents: number
  /** Corrections to a land before its time in some event, which is doubtful then. */
  outOfTheirTime: number
}

export function correctionReport(
  tree: TreeData,
  corrections: readonly PlaceCorrection[]
): CorrectionReport {
  const index = new CorrectionIndex(corrections)
  const matched = tree.places
    .map((place) => index.ofPlace(place))
    .filter(({ length }) => length > 0)
  const withPlace = new Set(matched.flat())
  const withEvents = new Set<PlaceCorrection>()
  const outOfTheirTime = new Set<PlaceCorrection>()
  const events = { country: 0, doubtful: 0, vouched: 0 }

  const { persons, couples, places } = correctPlaces(tree, corrections)
  const placesById = new Map(places.map((place) => [place.id, place]))
  for (const event of [
    ...persons.flatMap(({ birth, death }) => [birth, death]),
    ...couples.map(({ marriage }) => marriage),
  ]) {
    if (event?.correctedCountry === undefined) continue
    const correction = index.ofEvent(placesById.get(event.placeId!)!, event)!
    withEvents.add(correction)
    const standing = placeStanding({ placesById }, event)
    if (standing === 'corrected') events.country++
    else if (standing === 'vouched') events.vouched++
    else {
      events.doubtful++
      if (correction.country !== null) outOfTheirTime.add(correction)
    }
  }
  return {
    corrections: corrections.length,
    matchedPlaces: matched.length,
    events,
    withoutPlace: corrections.length - withPlace.size,
    withoutEvents: withPlace.size - withEvents.size,
    outOfTheirTime: outOfTheirTime.size,
  }
}
