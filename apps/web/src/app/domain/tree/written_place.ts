import {
  eventPlace,
  isPlacedOutOfItsTime,
  type LifeEvent,
  type TreeGraph,
} from '@monkiroots/shared'
import type { Phrase } from '../phrase'

/** The place of an event as somebody wrote it. */
export interface WrittenPlace {
  name: string
  /** It was taken for a namesake in a land the records had not reached: see `eventPlace`. */
  doubtful: boolean
}

export function writtenPlace(graph: TreeGraph, event: LifeEvent | null): WrittenPlace | null {
  const place = eventPlace(graph, event)
  return place && { name: place.name, doubtful: isPlacedOutOfItsTime(graph, event) }
}

/** "Port Glimmer", or "Port Glimmer · lugar dudoso". Nothing when nobody wrote a place. */
export function writtenPlacePhrase(place: WrittenPlace | null): string | Phrase | null {
  if (place === null || place.name === '') return null
  return place.doubtful ? { key: 'place.doubtful', params: { place: place.name } } : place.name
}
