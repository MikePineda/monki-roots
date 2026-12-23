import type { NestedPhrase } from '../phrase'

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
  /** One or two. The parts of a line are written with a point between them. */
  lines: readonly (readonly CardText[])[]
  /** `null` when it could name somebody living. */
  treeName: string | null
}

/** A card in the language of the reader: every text that leaves the app. */
export interface SaidCard {
  headline: string
  figure: string | null
  lines: readonly string[]
  treeName: string | null
  /** Says what this is: "Del árbol de la familia". */
  origin: string
}

export function sayCard(
  { headline, figure, lines, treeName }: ShareCard,
  say: (text: CardText) => string
): SaidCard {
  return {
    headline: say(headline),
    figure: figure === null ? null : say(figure),
    lines: lines.map((parts) => parts.map(say).join(' · ')),
    treeName,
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

function textsOf({ headline, lines, origin, treeName }: SaidCard): string[] {
  return [headline, ...lines, treeName === null ? origin : `${origin} · ${treeName}`]
}
