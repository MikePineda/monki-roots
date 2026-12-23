import type { LifeEvent, Place, TreeGraph } from '@monkiroots/shared'

/** An event with its place resolved. */
export interface LifeEventView {
  year: number | null
  /** GEDCOM X formal date, as imported. */
  formal: string | null
  /** The date as somebody wrote it. */
  original: string | null
  place: Place | null
}

export function lifeEventView(graph: TreeGraph, event: LifeEvent | null): LifeEventView | null {
  if (event === null) return null
  const { year, formal, original, placeId } = event
  const place = placeId === null ? null : (graph.placesById.get(placeId) ?? null)
  return { year, formal, original, place }
}
