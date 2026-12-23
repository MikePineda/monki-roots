import { eventPlace } from './event_place.ts'
import type { LifeEvent, Place, TreeGraph } from './tree_graph.ts'

export interface EventCountry {
  /** ISO 3166-1 alpha-2 in capitals. */
  countryCode: string
  /** The place is doubtful, or this is only its most likely country. */
  approximate: boolean
}

/**
 * The country of today in which an event happened; `null` when its place does not tell,
 * or is in a land before its time.
 */
export function eventCountry(graph: TreeGraph, event: LifeEvent | null): EventCountry | null {
  const place = eventPlace(graph, event)
  if (!place?.countryCode) return null
  return { countryCode: place.countryCode.toUpperCase(), approximate: place.approximate }
}

/** The same, only when there is no doubt about it. */
export function certainCountry(graph: TreeGraph, event: LifeEvent | null): string | null {
  return certainCountryOfPlace(eventPlace(graph, event))
}

/** The certain country of a place that `eventPlace` gave. */
export function certainCountryOfPlace(place: Place | null): string | null {
  return !place?.countryCode || place.approximate ? null : place.countryCode.toUpperCase()
}
