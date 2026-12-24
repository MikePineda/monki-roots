import type { LifeEvent, Place, TreeData } from '@monkiroots/shared'
import { CorrectionIndex } from '#domain/place_corrections/correction_index'
import type { PlaceCorrection } from '#domain/place_corrections/place_correction'

/**
 * A copy of the tree in which each event that a correction reaches says so
 * (`LifeEvent.correctedCountry`). The places stay as the import read them: `eventPlace` of
 * the core decides what a correction does. What is served has to be redacted before: an
 * event that is not there cannot be corrected.
 */
export function correctPlaces(tree: TreeData, corrections: readonly PlaceCorrection[]): TreeData {
  if (corrections.length === 0) return tree
  const index = new CorrectionIndex(corrections)
  const placesById = new Map<string, Place>(tree.places.map((place) => [place.id, place]))
  const correct = (event: LifeEvent | null): LifeEvent | null => {
    const place = placesById.get(event?.placeId ?? '')
    if (event === null || event.placeId === null || place === undefined) return event
    const correction = index.ofEvent(place, event)
    return correction === null ? event : { ...event, correctedCountry: correction.country }
  }
  return {
    ...tree,
    persons: tree.persons.map((person) => ({
      ...person,
      birth: correct(person.birth),
      death: correct(person.death),
    })),
    couples: tree.couples.map((couple) => ({ ...couple, marriage: correct(couple.marriage) })),
  }
}
