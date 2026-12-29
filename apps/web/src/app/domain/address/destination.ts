import { THREAD_PATH } from '../thread/thread_path'
import {
  COMMON_SURNAMES_PATH,
  COUNTRIES_PATH,
  FAMILY_TREE_PATH,
  FAN_PATH,
  JOURNEY_PATH,
  LINE_ENDS_PATH,
  MAP_PATH,
  PEOPLE_LIST_PATH,
  PEOPLE_PATH,
  PLACES_PATH,
  STAR_CHART_PATH,
  SURNAME_GENERATIONS_PATH,
  SURNAME_REACH_PATH,
  SURNAMES_PATH,
  TIMELINE_PATH,
  TIME_PATH,
} from './tree_path'

/** The five places of the app, in the order of the navigation. */
export const DESTINATIONS = ['home', 'people', 'places', 'time', 'surnames'] as const
export type DestinationId = (typeof DESTINATIONS)[number]

/** A way to look at what a destination holds: one of its tabs, and a page of its own. */
export interface DestinationMode {
  id: string
  /** Under the address of the tree. */
  path: string
}

export interface DestinationPlace {
  id: DestinationId
  /** Under the address of the tree; empty for its first page. */
  path: string
  /** In the order of the tabs. The first one is where the destination opens. Empty without tabs. */
  modes: readonly DestinationMode[]
}

const PLACES: Record<DestinationId, Omit<DestinationPlace, 'id'>> = {
  home: { path: '', modes: [] },
  people: {
    path: PEOPLE_PATH,
    modes: [
      { id: 'fan', path: FAN_PATH },
      { id: 'familyTree', path: FAMILY_TREE_PATH },
      { id: 'sky', path: STAR_CHART_PATH },
      { id: 'list', path: PEOPLE_LIST_PATH },
    ],
  },
  places: {
    path: PLACES_PATH,
    modes: [
      { id: 'map', path: MAP_PATH },
      { id: 'journey', path: JOURNEY_PATH },
      { id: 'countries', path: COUNTRIES_PATH },
    ],
  },
  time: {
    path: TIME_PATH,
    modes: [
      { id: 'thread', path: THREAD_PATH },
      { id: 'lineEnds', path: LINE_ENDS_PATH },
      { id: 'timeline', path: TIMELINE_PATH },
    ],
  },
  surnames: {
    path: SURNAMES_PATH,
    modes: [
      // The address of the destination itself, which it had before it had tabs.
      { id: 'yours', path: SURNAMES_PATH },
      { id: 'reach', path: SURNAME_REACH_PATH },
      { id: 'common', path: COMMON_SURNAMES_PATH },
      { id: 'generations', path: SURNAME_GENERATIONS_PATH },
    ],
  },
}

export function destination(id: DestinationId): DestinationPlace {
  return { id, ...PLACES[id] }
}

/** Where a destination opens: its first mode, or itself without modes. */
export function destinationPath(id: DestinationId): string {
  const { path, modes } = PLACES[id]
  return modes[0]?.path ?? path
}

/** `null` for a mode the destination does not have. */
export function modePath(id: DestinationId, mode: string): string | null {
  return PLACES[id].modes.find((one) => one.id === mode)?.path ?? null
}
