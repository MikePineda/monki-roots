import type { EstimatedYear } from '../genealogy/estimated_year.ts'
import { eventPlace } from '../genealogy/event_place.ts'
import type { LifeEvent, Place, TreeGraph } from '../genealogy/tree_graph.ts'
import { eventYear } from './event_year.ts'
import { recordedYear } from './person_year.ts'
import { writtenPlace, type WrittenPlace } from './written_place.ts'

/** An event with its place resolved. */
export interface LifeEventView {
  year: number | null
  /** The same year, ready to be shown: an estimate when somebody wrote "about". */
  dated: EstimatedYear | null
  /** GEDCOM X formal date, as imported. */
  formal: string | null
  /** The date as somebody wrote it. */
  original: string | null
  /** As far as it can be believed: see `eventPlace`. */
  place: Place | null
  /** For the reader, who is told when it is doubtful. */
  writtenPlace: WrittenPlace | null
}

export function lifeEventView(graph: TreeGraph, event: LifeEvent | null): LifeEventView | null {
  if (event === null) return null
  const { formal, original } = event
  return {
    ...{ year: recordedYear(event), dated: eventYear(event), formal, original },
    place: eventPlace(graph, event),
    writtenPlace: writtenPlace(graph, event),
  }
}
