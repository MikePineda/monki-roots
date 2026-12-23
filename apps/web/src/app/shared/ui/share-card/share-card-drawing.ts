import type { MapWorld } from '../world-map/map-marks'
import type { MapShade } from '../world-map/world-map.component'
import { layoutFan } from './share-card-fan'
import { layoutGenerations } from './share-card-generations'
import { layoutLedger } from './share-card-ledger'
import { layoutMap } from './share-card-map'
import type { CardArea, CardLayout, MeasureText } from './share-card-marks'
import { layoutPeriods } from './share-card-periods'
import { layoutSky, type CardSkyDrawing } from './share-card-sky'
import { layoutSteps } from './share-card-steps'

/** One bar of a row of them. `share` goes from 0 to 1. */
export interface CardBar {
  label: string
  count: string
  share: number
  isChosen: boolean
}

export interface CardLedgerEntry {
  number: string
  text: string
  /** Quieter: the text says that there is nothing to say. */
  isMissing: boolean
}

/** What a card may draw besides its words, everything in the ink of the paper theme. */
export type ShareCardDrawing =
  /** The places of a fan that are filled, 2 for the father of the centre and 3 for the mother. */
  | { kind: 'fan'; generations: number; known: readonly number[] }
  /** A star for each place of the family that is recorded, around whoever sends the card. */
  | ({ kind: 'sky' } & CardSkyDrawing)
  | { kind: 'map'; world: MapWorld; shades: readonly MapShade[]; frame: readonly string[] }
  | { kind: 'periods'; bars: readonly CardBar[] }
  | { kind: 'generations'; rows: readonly CardBar[] }
  | { kind: 'ledger'; entries: readonly CardLedgerEntry[] }
  | { kind: 'steps'; steps: number }

/** Every text inside a drawing: the fonts have to hold their letters before it is measured. */
export function drawnTexts(drawing: ShareCardDrawing): string[] {
  switch (drawing.kind) {
    case 'periods':
      return drawing.bars.flatMap(({ label, count }) => [label, count])
    case 'generations':
      return drawing.rows.flatMap(({ label, count }) => [label, count])
    case 'ledger':
      return drawing.entries.flatMap(({ number, text }) => [number, text])
    default:
      return []
  }
}

/** What is painted besides the frame of the card. */
export type DrawnCard = CardLayout

/** A drawing that knows its height, before anybody knows where it goes. */
export interface PlacedDrawing {
  height: number
  at: (x: number, y: number) => DrawnCard
}

/** As large as the room allows; `null` when it is too small to be read. */
export function layoutDrawing(
  drawing: ShareCardDrawing,
  room: Pick<CardArea, 'width' | 'height'>,
  measure: MeasureText
): PlacedDrawing | null {
  switch (drawing.kind) {
    case 'fan':
      return layoutFan(drawing, room)
    case 'sky':
      return layoutSky(drawing, room)
    case 'map':
      return layoutMap(drawing, room)
    case 'periods':
      return layoutPeriods(drawing.bars, room, measure)
    case 'generations':
      return layoutGenerations(drawing.rows, room, measure)
    case 'ledger':
      return layoutLedger(drawing.entries, room, measure)
    case 'steps':
      return layoutSteps(drawing.steps, room)
  }
}
