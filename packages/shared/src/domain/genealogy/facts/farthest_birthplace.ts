import { greatCircleDistance } from '../../places/great_circle_distance.ts'
import type { Coordinates } from '../../places/place_country.ts'
import { NO_PERSON, personIndex } from '../tree_graph.ts'
import type { Place, TreeGraph } from '../tree_graph.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

export interface FarthestBirthplaceFact {
  kind: 'farthest_birthplace'
  person: FactPerson
  /** From the viewer's birthplace, along the surface of the Earth. Not rounded. */
  kilometres: number
}

/**
 * The ancestor born farthest from where the viewer was; the smallest id among
 * equals. `null` unless both places have coordinates, which few have, and are
 * apart.
 */
export function farthestBirthplace(
  graph: TreeGraph,
  viewerId: string
): FarthestBirthplaceFact | null {
  const { persons, placesById } = graph
  const ownPlaceId = persons[personIndex(graph, viewerId)].birth?.placeId
  const own = coordinatesOf(ownPlaceId ? (placesById.get(ownPlaceId) ?? null) : null)
  if (own === null) return null
  const distances = new Map<Place, number | null>()
  let farthest = NO_PERSON
  let kilometres = 0
  const { nameable, birthPlaces } = viewerAncestry(graph, viewerId)
  for (const row of nameable) {
    const place = birthPlaces[row]
    if (place === null) continue
    let distance = distances.get(place)
    if (distance === undefined) {
      const there = coordinatesOf(place)
      distance = there === null ? null : greatCircleDistance(own, there)
      distances.set(place, distance)
    }
    // Somebody born where the viewer was is never the answer.
    if (distance === null || distance === 0 || distance < kilometres) continue
    if (distance > kilometres || persons[row].id < persons[farthest].id) {
      farthest = row
      kilometres = distance
    }
  }
  if (farthest === NO_PERSON) return null
  return { kind: 'farthest_birthplace', person: factPerson(persons[farthest])!, kilometres }
}

function coordinatesOf(place: Place | null): Coordinates | null {
  if (place === null || place.lat === null || place.lng === null) return null
  return { lat: place.lat, lng: place.lng }
}
