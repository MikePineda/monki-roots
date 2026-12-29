import { THREAD_PATH } from '../thread/thread_path'
import {
  FAMILY_TREE_PATH,
  FAN_PATH,
  JOURNEY_PATH,
  LINE_ENDS_PATH,
  MAP_PATH,
  STAR_CHART_PATH,
  TIMELINE_PATH,
} from './tree_path'

/**
 * What the pages of a tree were called before the five destinations, in Spanish and in
 * English, and where each one lives now. Installed apps, links that were shared and the
 * addresses inside invitations and cards still say the old names: every one leads to its
 * new home, with whatever its query says. None of them is ever given to another page.
 */
export const OLD_ADDRESSES: readonly (readonly [old: string, home: string])[] = [
  ['hilo', THREAD_PATH],
  ['thread', THREAD_PATH],
  ['abanico', FAN_PATH],
  ['abanico/:personId', `${FAN_PATH}/:personId`],
  ['fan', FAN_PATH],
  ['fan/:personId', `${FAN_PATH}/:personId`],
  ['arbol', FAMILY_TREE_PATH],
  ['tree', FAMILY_TREE_PATH],
  ['carta-celeste', STAR_CHART_PATH],
  ['star-chart', STAR_CHART_PATH],
  ['mapa', MAP_PATH],
  ['map', MAP_PATH],
  ['viaje', JOURNEY_PATH],
  ['journey', JOURNEY_PATH],
  ['donde-se-corta', LINE_ENDS_PATH],
  ['line-ends', LINE_ENDS_PATH],
  ['linea-del-tiempo', TIMELINE_PATH],
  ['timeline', TIMELINE_PATH],
]
