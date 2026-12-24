import { eventPlace, placeStanding, type PlaceStanding } from '../genealogy/event_place.ts'
import type { LifeEvent, TreeGraph } from '../genealogy/tree_graph.ts'

/** The place of an event as somebody wrote it. */
export interface WrittenPlace {
  name: string
  /** Nobody can believe it: see `eventPlace`. */
  doubtful: boolean
  /** The doubt is of whoever keeps the tree, not of the rule of the places out of their time. */
  doubtedByKeeper?: true
  /** The country they say it was in, which is not what was written. ISO 3166-1 alpha-2. */
  locatedIn?: string
}

const DOUBTFUL: ReadonlySet<PlaceStanding | null> = new Set(['out_of_its_time', 'doubted'])

export function writtenPlace(graph: TreeGraph, event: LifeEvent | null): WrittenPlace | null {
  const place = eventPlace(graph, event)
  if (place === null) return null
  const standing = placeStanding(graph, event)
  return {
    ...{ name: place.name, doubtful: DOUBTFUL.has(standing) },
    ...(standing === 'doubted' && { doubtedByKeeper: true }),
    ...(standing === 'corrected' && { locatedIn: place.countryCode! }),
  }
}
