import type { EstimatedYear, LifeEvent, Place, TreeGraph } from '@monkiroots/shared'
import { eventYear } from './event_year'
import { recordedYear } from './person_year'

/** An event with its place resolved. */
export interface LifeEventView {
  year: number | null
  /** The same year, ready to be shown: an estimate when somebody wrote "about". */
  dated: EstimatedYear | null
  /** GEDCOM X formal date, as imported. */
  formal: string | null
  /** The date as somebody wrote it. */
  original: string | null
  place: Place | null
}

export function lifeEventView(graph: TreeGraph, event: LifeEvent | null): LifeEventView | null {
  if (event === null) return null
  const { formal, original, placeId } = event
  const place = placeId === null ? null : (graph.placesById.get(placeId) ?? null)
  return { year: recordedYear(event), dated: eventYear(event), formal, original, place }
}
