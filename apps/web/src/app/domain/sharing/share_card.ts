import type { NestedPhrase } from '../phrase'
import { drawnWords, sayDrawing, type CardDrawing } from './card_drawing'

/** Words already, or a text of the catalogs. */
export type CardText = string | NestedPhrase

/**
 * Something worth sending to the family, before it has a language. Whatever can
 * describe itself as one can be shared. Names come from a `CardCast` only.
 * Others will read it, so it says what the sender would: "my grandfather", where the
 * page says "your grandfather". Its sentences are the `card` texts of the catalogs.
 */
export interface ShareCard {
  /** What it is about. */
  headline: CardText
  /** Its number, for the eye: a line below says it too. */
  figure: CardText | null
  /** Between the headline and the lines; it takes the place of the figure. */
  drawing?: CardDrawing
  /** One to three. The parts of a line are written with a point between them. */
  lines: readonly (readonly CardText[])[]
}

/** A card in the language of the reader: every text that leaves the app. */
export interface SaidCard {
  headline: string
  figure: string | null
  drawing?: CardDrawing<string>
  lines: readonly string[]
  /** Says what this is, "Del árbol de mi familia". Never the name of the tree: it can name somebody living. */
  origin: string
}

export function sayCard(
  { headline, figure, drawing, lines }: ShareCard,
  say: (text: CardText) => string
): SaidCard {
  return {
    headline: say(headline),
    figure: figure === null ? null : say(figure),
    ...(drawing && { drawing: sayDrawing(drawing, say) }),
    lines: lines.map((parts) => parts.map(say).join(' · ')),
    origin: say({ key: 'card.origin', params: {} }),
  }
}

/** What "copy the text" copies, one thought in each line. */
export function cardText(card: SaidCard): string {
  return textsOf(card).join('\n')
}

/** The same for whoever hears the image: every thought ends, so there is a pause. */
export function cardAlt(card: SaidCard): string {
  return textsOf(card)
    .map((text) => (/[.!?]$/.test(text) ? text : `${text}.`))
    .join(' ')
}

function textsOf({ headline, drawing, lines, origin }: SaidCard): string[] {
  return [headline, ...lines, ...(drawing ? drawnWords(drawing) : []), origin]
}
