import { latestUndatedYear } from './latest_undated_year.ts'
import { firstYearOf, isOutOfItsTime } from './out_of_its_time.ts'
import type { LifeEvent, Place, TreeGraph } from './tree_graph.ts'

/**
 * How far the place of an event can be believed, and who says so:
 * - `recorded`: nobody doubts it.
 * - `out_of_its_time`: it is in a land that the records reached later (`isOutOfItsTime`),
 *   by its own year or, without one, by those of the family (`latestUndatedYear`).
 * - `vouched`: the owner of the tree confirmed the country it has, whatever the year.
 * - `corrected`: the owner said that it was in another country.
 * - `doubted`: the owner does not believe it, or corrected it to a land before its time.
 */
export type PlaceStanding = 'recorded' | 'out_of_its_time' | 'vouched' | 'corrected' | 'doubted'

/**
 * The place of an event as far as it can be believed: the only way to a place from an
 * event. The word of the owner comes first (`LifeEvent.correctedCountry`), then the rule of
 * the places out of their time. A place that is not believed keeps only what was written: no
 * country, no coordinates and no standardised text, which names the same land. A corrected
 * one keeps the same and has the country of the owner, for certain. It is asked for each
 * event, because one place can be right for a person of 1700 and wrong for one of 500.
 */
export function eventPlace(graph: TreeGraph, event: LifeEvent | null): Place | null {
  const place = recordedPlace(graph, event)
  if (place === null) return null
  switch (standingOf(graph, place, event!)) {
    case 'recorded':
      return place
    case 'vouched':
      return place.approximate ? { ...place, approximate: false } : place
    case 'corrected':
      return {
        ...onlyWritten(place),
        ...{ countryCode: event!.correctedCountry!, precision: 'country', approximate: false },
      }
    case 'doubted':
    case 'out_of_its_time':
      return onlyWritten(place)
  }
}

/** `null` for an event without a known place. */
export function placeStanding(graph: TreeGraph, event: LifeEvent | null): PlaceStanding | null {
  const place = recordedPlace(graph, event)
  return place === null ? null : standingOf(graph, place, event!)
}

/**
 * Whether the place of an event is doubtful for being in a land before its time. Not when
 * the owner of the tree said something of it: see `placeStanding`.
 */
export function isPlacedOutOfItsTime(graph: TreeGraph, event: LifeEvent | null): boolean {
  return placeStanding(graph, event) === 'out_of_its_time'
}

function standingOf(graph: TreeGraph, place: Place, event: LifeEvent): PlaceStanding {
  const { correctedCountry } = event
  if (correctedCountry === undefined) {
    return isRecordedOutOfItsTime(graph, place, event) ? 'out_of_its_time' : 'recorded'
  }
  if (correctedCountry === null) return 'doubted'
  if (correctedCountry === place.countryCode?.toUpperCase()) return 'vouched'
  const land = { countryCode: correctedCountry, lat: null, lng: null }
  return isOutOfItsTime(land, event) ? 'doubted' : 'corrected'
}

function isRecordedOutOfItsTime(graph: TreeGraph, place: Place, event: LifeEvent): boolean {
  if (event.year !== null) return isOutOfItsTime(place, event)
  const firstYear = firstYearOf(place)
  return firstYear !== null && (latestUndatedYear(graph, event) ?? firstYear) < firstYear
}

function onlyWritten({ id, name }: Place): Place {
  return {
    ...{ id, name, standardName: null },
    ...{ lat: null, lng: null, countryCode: null, precision: 'unknown', approximate: true },
  }
}

function recordedPlace({ placesById }: TreeGraph, event: LifeEvent | null): Place | null {
  const placeId = event?.placeId ?? null
  return placeId === null ? null : (placesById.get(placeId) ?? null)
}
