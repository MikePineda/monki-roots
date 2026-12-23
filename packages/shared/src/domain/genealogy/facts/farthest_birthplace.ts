import { greatCircleDistance } from '../../places/great_circle_distance.ts'
import type { Coordinates } from '../../places/place_country.ts'
import { compareText } from '../ranked_counts.ts'
import { personIndex } from '../tree_graph.ts'
import type { Person, TreeGraph } from '../tree_graph.ts'
import { deceasedAncestors } from './deceased_ancestors.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'
import { firstInOrder } from './first_in_order.ts'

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
  const { persons } = graph
  const own = birthCoordinates(graph, persons[personIndex(graph, viewerId)])
  if (own === null) return null
  const born: { person: FactPerson; kilometres: number }[] = []
  for (const row of deceasedAncestors(graph, viewerId)) {
    const person = factPerson(persons[row])
    const there = birthCoordinates(graph, persons[row])
    if (person === null || there === null) continue
    born.push({ person, kilometres: greatCircleDistance(own, there) })
  }
  const farthest = firstInOrder(
    born,
    (a, b) => b.kilometres - a.kilometres || compareText(a.person.id, b.person.id)
  )
  if (farthest === null || farthest.kilometres === 0) return null
  return { kind: 'farthest_birthplace', ...farthest }
}

function birthCoordinates(graph: TreeGraph, { birth }: Person): Coordinates | null {
  const place = birth?.placeId ? graph.placesById.get(birth.placeId) : undefined
  if (place === undefined || place.lat === null || place.lng === null) return null
  return { lat: place.lat, lng: place.lng }
}
