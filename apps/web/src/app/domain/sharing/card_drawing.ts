import type { CountryClass } from '../origins/country_class'
import type { WorldMap } from '../origins/world_map'
import type { CardText } from './share_card'

/** One stretch of time. */
export interface CardPeriod<Text> {
  label: Text
  count: Text
  /** Of the tallest bar, from 0 to 1. */
  share: number
  isChosen: boolean
}

/** One generation. */
export interface CardGeneration<Text> {
  label: Text
  /** "81 de 256". */
  count: Text
  /** Known, from 0 to 1. */
  share: number
  isChosen: boolean
}

/** One entry of a list. */
export interface CardEntry<Text> {
  number: string
  text: Text
  /** `text` says that there is none, and is no surname. */
  isMissing: boolean
}

export interface CardShade {
  code: string
  tone: `class-${CountryClass}` | 'guess'
}

/**
 * What a card draws, without saying how. `Text` is a `CardText` until the card is
 * said in a language, and then a string. No drawing names a person.
 */
export type CardDrawing<Text = CardText> =
  /** The places of the fan that are filled, as Ahnentafel positions. */
  | { kind: 'fan'; generations: number; known: readonly number[] }
  /** A star for each recorded ancestor, around whoever sends the card: see `CardSky`. */
  | { kind: 'sky'; x: Int16Array; y: Int16Array; hangsFrom: Int32Array; magnitudes: Uint8Array }
  | {
      kind: 'map'
      world: WorldMap
      /** Most ancestors first. */
      shades: readonly CardShade[]
      /** The countries that have to be seen, the most important first. */
      frame: readonly string[]
    }
  | { kind: 'periods'; bars: readonly CardPeriod<Text>[] }
  | { kind: 'generations'; rows: readonly CardGeneration<Text>[] }
  | { kind: 'ledger'; entries: readonly CardEntry<Text>[] }
  /** The steps from the first person of a line to the last one. */
  | { kind: 'steps'; steps: number }

/** The drawing in the language of the reader. */
export function sayDrawing(
  drawing: CardDrawing,
  say: (text: CardText) => string
): CardDrawing<string> {
  switch (drawing.kind) {
    case 'periods':
      return {
        ...drawing,
        bars: drawing.bars.map((bar) => ({ ...bar, label: say(bar.label), count: say(bar.count) })),
      }
    case 'generations':
      return {
        ...drawing,
        rows: drawing.rows.map((row) => ({ ...row, label: say(row.label), count: say(row.count) })),
      }
    case 'ledger':
      return {
        ...drawing,
        entries: drawing.entries.map((entry) => ({ ...entry, text: say(entry.text) })),
      }
    default:
      return drawing
  }
}

/** The words that are inside a drawing, for whoever copies the text or hears the image. */
export function drawnWords(drawing: CardDrawing<string>): string[] {
  switch (drawing.kind) {
    case 'periods':
      return drawing.bars.map(({ label, count }) => `${label}: ${count}`)
    case 'generations':
      return drawing.rows.map(({ label, count }) => `${label}: ${count}`)
    case 'ledger':
      return drawing.entries.map(({ number, text }) => `${number}. ${text}`)
    default:
      return []
  }
}
