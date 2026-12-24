import type { TreeMark } from './family-tree-marks'

/** The whole card, one with a short name, only the portrait, or a dot. */
export type TreeCardSize = 'full' | 'small' | 'mini' | 'dot'

/** Pixels across that a card needs for each size; the first two at the normal size of text. */
export const FULL_FROM = 164
export const SMALL_FROM = 84
/** The focus has its name from much farther away: it is always told apart. */
const FOCUS_FROM = 42
/** Below this a portrait is a stain and initials cannot be read: a dot for each person. */
export const FRAME_FROM = 34

const FULL_GUTTER = 16
const SMALL_GUTTER = 8
const SMALL_WIDEST = 104
const MINI = { share: 0.78, widest: 56 }
/** Of the frame and of the dot of somebody who is drawn elsewhere. */
const REFERENCE = 0.68
const DOT = { gap: 1.25, widest: 10, least: 1 }

/** Of the text of a card, in pixels at the normal size of text. */
const NAME_LINE = 21
const LINE = 18
/** A little more than the letters take, so that a real name never needs one line more. */
const NAME_LETTER = 7.5
const CAPTION_LETTER = 7.6
/** Years, and a remark under them: more is on no card. */
const FULL_LINES = 2
const SMALL_LINES = 4
/** These do not grow with the text. A frame comes with the room below it. */
const FULL_PADDING = 18
const SMALL_PADDING = 10
const FULL_FACE = 84
const SMALL_FACE = 54
/** The focus has the largest portrait, with the words beside it. */
const FOCUS = { face: 96, tall: 138, around: 28, text: 146, least: 66 }
const FOCUS_WIDEST = 190
/** Across, of the portrait beside the name on the small card of the focus, with its margins. */
export const FOCUS_FACE = 50
const FOCUS_LETTERS = 8
export const ACTION = 44
const TARGET = 44
const MOST_NAME_LINES = 2
/** Of a row that has only ways to what is not drawn, in rooms. */
const EDGES = 0.7
/** Between a card and the foot of the row above it. */
const CLEAR = { full: 36, small: 20 }

/** What every card of a row has, in its own rooms. */
export interface RowHeights {
  /** From the foot of the row to the one above it, or to what hangs from that one. */
  tall: number
  /** Below the foot, for what a card offers besides itself. */
  hang: number
  /** Pixels of a full card. */
  full: number
}

/**
 * How high the rows have to be so that no card, at any zoom, reaches the next one. Worked out
 * from the names, which nothing measures, and the same with a portrait or without.
 */
export function cardHeights(
  spots: readonly { mark: TreeMark; row: number }[],
  text: number
): Map<number, RowHeights> {
  const rows = new Map<number, { full: number; actions: number; focus: number }>()
  const letters = Math.floor((FULL_FROM * text - FULL_GUTTER - FULL_PADDING) / (NAME_LETTER * text))
  for (const [at, { mark, row }] of spots.entries()) {
    const own = rows.get(row) ?? { full: 0, actions: 0, focus: 0 }
    rows.set(row, own)
    // Small at any zoom.
    if (mark.kind === 'reference') own.full = Math.max(own.full, smallHeight(text))
    if (mark.kind !== 'person') continue
    const names = linesOf(mark.name, letters)
    own.full = Math.max(
      own.full,
      FULL_PADDING + FULL_FACE + (names * NAME_LINE + FULL_LINES * LINE) * text
    )
    own.actions = Math.max(own.actions, mark.actions?.length ?? 0)
    if (at === 0) own.focus = focusHeight(mark, text)
  }
  const small = (smallHeight(text) + CLEAR.small * text) / (SMALL_FROM * text)
  return new Map(
    [...rows].map(([row, { full, actions, focus }]) => {
      // Nobody in it: only what leads farther up.
      if (full === 0) return [row, { tall: EDGES, full, hang: 0 }]
      const tall = Math.max(
        small,
        (full + CLEAR.full * text) / (FULL_FROM * text),
        focus === 0 ? 0 : (focus + CLEAR.small * text) / SMALL_FROM
      )
      // The focus offers it from nearer than the others do.
      const from = focus === 0 ? FULL_FROM * text : SMALL_FROM
      return [row, { tall, full, hang: (actions * ACTION) / from }]
    })
  )
}

/** A window that was moved to another layout has the same pixels but for their last digits. */
const SAME = 1e-6

/** What a card is when it has so many pixels across. */
export function sizeOf(pixels: number, text: number): TreeCardSize {
  if (pixels + SAME >= FULL_FROM * text) return 'full'
  if (pixels + SAME >= SMALL_FROM * text) return 'small'
  return pixels + SAME >= FRAME_FROM ? 'mini' : 'dot'
}

/** The card that leads to somebody who is drawn elsewhere is never a full one. */
export const referenceSize = (size: TreeCardSize) => (size === 'full' ? 'small' : size)

export function referenceWidth(size: TreeCardSize, pixels: number, text: number): number {
  const width = widthOf(size, pixels, text)
  return size === 'mini' || size === 'dot' ? width * REFERENCE : width
}

export function widthOf(size: TreeCardSize, pixels: number, text: number): number {
  if (size === 'full') return FULL_FROM * text - FULL_GUTTER
  if (size === 'small') return Math.min(pixels - SMALL_GUTTER, SMALL_WIDEST * text)
  if (size === 'mini') return Math.min(pixels * MINI.share, MINI.widest)
  return Math.max(DOT.least, Math.min(pixels - DOT.gap, DOT.widest))
}

/** Of a person: the same for a whole row. */
export function heightOf(size: TreeCardSize, width: number, full: number, text: number): number {
  if (size === 'full') return full
  if (size === 'small') return smallHeight(text)
  return size === 'mini' ? width * 1.25 : width
}

const smallHeight = (text: number) => SMALL_PADDING + SMALL_FACE + SMALL_LINES * LINE * text

/** Of what leads to the generations that are not drawn. */
export function edgeHeight(size: TreeCardSize, text: number): number {
  if (size === 'full') return SMALL_PADDING + 3 * LINE * text
  return size === 'small' ? Math.max(TARGET, SMALL_PADDING + LINE * text) : LINE * text
}

/** The least pixels for one room with which the focus still has its name. */
export function focusFrom(text: number): number {
  return Math.min(SMALL_FROM, FOCUS_FROM * text)
}

/** Of the focus: whole and with its name from much farther than the others. */
export function focusSize(half: number, zoom: number, text: number): TreeCardSize {
  const least = FOCUS.face + FOCUS.around + FOCUS.least * text
  if (zoom >= SMALL_FROM * 0.98 && 2 * half * zoom >= least) return 'full'
  if (zoom >= focusFrom(text)) return 'small'
  return zoom >= FRAME_FROM / 2 ? 'mini' : 'dot'
}

export function focusBox(size: TreeCardSize, half: number, zoom: number, text: number) {
  const most = FOCUS.face + FOCUS.around + FOCUS.text * text
  if (size === 'full') return Math.min(most, 2 * half * zoom - SMALL_GUTTER / 2)
  if (size === 'small') return Math.min(FOCUS_WIDEST * text, 2 * half * zoom - SMALL_GUTTER / 2)
  return size === 'mini' ? Math.min(MINI.widest, zoom * 1.1) : DOT.widest
}

/** Of the small card of the focus: the portrait beside the name, or the name alone. */
export function hasFocusFace(width: number, text: number): boolean {
  return width - FOCUS_FACE - 4 >= FOCUS_LETTERS * CAPTION_LETTER * text
}

export const smallFocusHeight = (text: number) =>
  SMALL_PADDING + Math.max(SMALL_FACE, (SMALL_LINES - 1) * LINE * text)

export function focusHeight({ name }: TreeMark, text: number): number {
  const letters = Math.max(4, Math.floor((FOCUS.least * text) / (NAME_LETTER * text)))
  const words = linesOf(name, letters) * NAME_LINE + (FULL_LINES + 1) * LINE
  return Math.max(FOCUS.tall, FULL_PADDING + words * text)
}

/** For a small card: the given name with the first surname on two lines, or what fits on one. */
export function smallName(
  { cardNames, shortNames, name }: TreeMark,
  width: number,
  text: number
): string {
  const letters = Math.floor((width - 4) / (CAPTION_LETTER * text))
  for (const one of cardNames ?? []) {
    const fits = one.split(/\s+/).every((word) => word.length <= letters)
    if (fits && linesOf(one, letters) <= MOST_NAME_LINES) return one
  }
  return fittingName(shortNames, width, text) || name
}

/** Lines that a text takes when its words wrap whole. */
export function linesOf(text: string, letters: number): number {
  let [lines, used] = [1, 0]
  for (const word of text.split(/\s+/)) {
    const needed = used === 0 ? word.length : used + 1 + word.length
    if (needed <= letters) used = needed
    else {
      // A word longer than the card breaks.
      if (used > 0) lines++
      lines += Math.max(0, Math.ceil(word.length / letters) - 1)
      used = word.length % letters || Math.min(word.length, letters)
    }
  }
  return lines
}

/** The first of the short names that fits in one line of a small card. */
export function fittingName(names: readonly string[], width: number, text: number): string {
  const letters = (width - 4) / (CAPTION_LETTER * text)
  return names.find((name) => name.length <= letters) ?? names.at(-1) ?? ''
}
