import type { LifeEvent, TreeGraph } from './tree_graph.ts'

export interface EventCountry {
  /** ISO 3166-1 alpha-2 in capitals. */
  countryCode: string
  /** The place is doubtful, or this is only its most likely country. */
  approximate: boolean
}

/** The country of today in which an event happened; `null` when its place does not tell. */
export function eventCountry(graph: TreeGraph, event: LifeEvent | null): EventCountry | null {
  const placeId = event?.placeId ?? null
  const place = placeId === null ? undefined : graph.placesById.get(placeId)
  if (!place?.countryCode) return null
  return { countryCode: place.countryCode.toUpperCase(), approximate: place.approximate }
}

/** The same, only when there is no doubt about it. */
export function certainCountry(graph: TreeGraph, event: LifeEvent | null): string | null {
  const country = eventCountry(graph, event)
  return country === null || country.approximate ? null : country.countryCode
}
