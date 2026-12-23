import { isOutOfItsTime } from './out_of_its_time.ts'
import type { LifeEvent, Place, TreeGraph } from './tree_graph.ts'

/** Only the places of a tree are needed, so a report can ask without the whole graph. */
type Places = Pick<TreeGraph, 'placesById'>

/**
 * The place of an event as far as it can be believed: the only way to a place from an
 * event. When the event is out of the time of its land (`isOutOfItsTime`), only what was
 * written is left: no country, no coordinates and no standardised text, which names the
 * wrong land. It is asked for each event, because one place can be right for a person of
 * 1700 and wrong for one of 500.
 */
export function eventPlace(graph: Places, event: LifeEvent | null): Place | null {
  const place = recordedPlace(graph, event)
  if (place === null || !isOutOfItsTime(place.countryCode, event!.year)) return place
  return {
    ...{ id: place.id, name: place.name, standardName: null },
    ...{ lat: null, lng: null, countryCode: null, precision: 'unknown', approximate: true },
  }
}

/** Whether the place of an event is doubtful for being in a land before its time. */
export function isPlacedOutOfItsTime(graph: Places, event: LifeEvent | null): boolean {
  const place = recordedPlace(graph, event)
  return place !== null && isOutOfItsTime(place.countryCode, event!.year)
}

function recordedPlace({ placesById }: Places, event: LifeEvent | null): Place | null {
  const placeId = event?.placeId ?? null
  return placeId === null ? null : (placesById.get(placeId) ?? null)
}
