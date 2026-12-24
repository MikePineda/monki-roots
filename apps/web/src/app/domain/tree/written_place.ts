import {
  eventPlace,
  placeStanding,
  type LifeEvent,
  type PlaceStanding,
  type TreeGraph,
} from '@monkiroots/shared'
import { countryName } from '../fan/country_name'
import type { Language } from '../language'
import type { Phrase } from '../phrase'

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

/**
 * "Port Glimmer", "Port Glimmer · lugar dudoso", or "Port Glimmer · ubicado en Georgia por
 * quien cuida este árbol". Nothing when nobody wrote a place.
 */
export function writtenPlacePhrase(
  place: WrittenPlace | null,
  language: Language
): string | Phrase | null {
  if (place === null || place.name === '') return null
  const { name, doubtful, locatedIn } = place
  if (doubtful) return { key: 'place.doubtful', params: { place: name } }
  if (locatedIn === undefined) return name
  const params = { place: name, country: countryName(locatedIn, language) }
  return { key: 'place.corrected', params }
}
