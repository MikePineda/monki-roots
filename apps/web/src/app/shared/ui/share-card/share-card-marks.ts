/** The display serif, or the interface sans. */
export type CardFace = 'display' | 'interface'
export interface CardFont {
  face: CardFace
  weight: 400 | 500 | 600
  size: number
}
/** A token, always of the paper theme. */
export type CardTone =
  | 'surface-0'
  | 'surface-2'
  | 'ink-1'
  | 'ink-2'
  | 'hairline'
  | 'ramp-1'
  | 'ramp-2'
  | 'ramp-3'
  | 'ramp-4'
  | 'ramp-6'

/** One line of text. `y` is its baseline. */
export interface CardRun {
  text: string
  x: number
  y: number
  font: CardFont
  tone: CardTone
  /** Every digit as wide as the widest one: canvas has no `tabular-nums`. */
  tabular: boolean
}
export interface CardBox {
  x: number
  y: number
  width: number
  height: number
  tone: CardTone
}
/** A circle; without a line it is filled. */
export interface CardRing {
  x: number
  y: number
  radius: number
  line: number | null
  /** Of the line or of the inside; `ink-1` when it does not say. */
  tone?: CardTone
}
/** A rectangle of the card. */
export interface CardArea {
  x: number
  y: number
  width: number
  height: number
}
/** An SVG path in units of its own: `scale` pixels each, from the point `x`, `y` of the card. */
export interface CardShape {
  path: string
  x: number
  y: number
  scale: number
  /** Nothing is painted outside. */
  clip?: CardArea
  fill?: CardTone
  /** Instead of a fill: lines at an angle, for what is only a guess. */
  hatch?: CardTone
  /** `width` in pixels of the card. */
  line?: { tone: CardTone; width: number }
}
export interface CardLayout {
  runs: CardRun[]
  boxes: CardBox[]
  /** Over the boxes and under the rings. */
  shapes: CardShape[]
  rings: CardRing[]
}

/** Width of a text in the units of the card. */
export type MeasureText = (text: string, font: CardFont, tabular: boolean) => number
