import type { TreeMark } from './family-tree-marks'

/** A face with the whole name, one with the given name, the face alone, or a dot. */
export type TreeCardSize = 'full' | 'small' | 'mini' | 'dot'

/** Pixels across that a person needs for each size; the first two at the normal size of text. */
export const FULL_FROM = 164
export const SMALL_FROM = 84
/** The focus has its name from much farther away: it is always told apart. */
const FOCUS_FROM = 42
/** Below this a portrait is a stain and initials cannot be read: a dot for each person. */
export const FRAME_FROM = 40

const FULL_GUTTER = 16
const SMALL_GUTTER = 8
const SMALL_WIDEST = 104
/** The face alone, in the height of a finger. */
const MINI = { share: 0.62, least: 34, widest: 52 }
const TARGET = 48
/** Of the face and of the dot of somebody who is drawn elsewhere. */
const REFERENCE = 0.68
const DOT = { gap: 1.25, widest: 10, least: 1 }

/** Of the text under a face, in pixels at the normal size of text. */
const NAME_LINE = 25
const LINE = 20
/** A little more than the letters take, so that a real name never needs one line more. */
const NAME_LETTER = 8.4
const CAPTION_LETTER = 7.6
/** Years, and a remark under them: more is under no face. */
const FULL_LINES = 2
/** These do not grow with the text. */
const FULL_FACE = 80
const SMALL_FACE = 56
/** With a line more under it than the others of its row, so that all of them are as tall. */
const LESSER_FACE = 36
/** Between a face and the words under it. */
export const UNDER_FACE = 4
/** The focus has the largest face. */
const FOCUS = { face: 84, small: 44, widest: 220, least: 150 }
export const ACTION = 44
/** Of a row that has only ways to what is not drawn, in rooms. */
const EDGES = 0.7
/** Between a name and the face under it. */
const CLEAR = { full: 36, small: 20, mini: 6 }

/** What every card of a row has, in its own rooms. */
export interface RowHeights {
  /** From the foot of the row to the one above it, or to what hangs from that one. */
  tall: number
  /** Below the foot, for what a card offers besides itself. */
  hang: number
  /** Pixels of a full card. */
  full: number
}

/** Whoever has a face, or a ring in the place of one. */
const hasFace = ({ kind, missing }: TreeMark) =>
  kind === 'person' || kind === 'reference' || missing === true

/**
 * How high the rows have to be so that nobody, at any zoom, reaches the next one. Worked out
 * from the names, which nothing measures, and the same with a portrait or without.
 */
export function cardHeights(
  spots: readonly { mark: TreeMark; row: number }[],
  text: number
): Map<number, RowHeights> {
  const rows = new Map<number, { full: number; actions: number; focus: number }>()
  const letters = Math.floor((FULL_FROM - FULL_GUTTER / text) / NAME_LETTER)
  for (const [at, { mark, row }] of spots.entries()) {
    const own = rows.get(row) ?? { full: 0, actions: 0, focus: 0 }
    rows.set(row, own)
    // Small at any zoom.
    if (hasFace(mark)) own.full = Math.max(own.full, smallHeight(text))
    if (mark.kind !== 'person') continue
    own.full = Math.max(
      own.full,
      FULL_FACE + UNDER_FACE + (linesOf(mark.name, letters) * NAME_LINE + FULL_LINES * LINE) * text
    )
    own.actions = Math.max(own.actions, mark.actions?.length ?? 0)
    if (at === 0) {
      const whole = (focusHeight(mark, text) + CLEAR.small * text) / focusFullFrom(text)
      own.focus = Math.max(whole, (smallFocusHeight(text) + UNDER_FACE * 2) / focusFrom(text))
    }
  }
  const small = Math.max(
    (smallHeight(text) + CLEAR.small * text) / (SMALL_FROM * text),
    (TARGET + CLEAR.mini) / FRAME_FROM
  )
  return new Map(
    [...rows].map(([row, { full, actions, focus }]) => {
      // Nobody in it: only what leads farther up.
      if (full === 0) return [row, { tall: EDGES, full, hang: 0 }]
      const tall = Math.max(small, (full + CLEAR.full * text) / (FULL_FROM * text), focus)
      // The focus offers it from nearer than the others do.
      const from = focus === 0 ? FULL_FROM * text : SMALL_FROM
      return [row, { tall, full, hang: (actions * ACTION) / from }]
    })
  )
}

/** A window that was moved to another layout has the same pixels but for their last digits. */
const SAME = 1e-6

/** What somebody is when they have so many pixels across. */
export function sizeOf(pixels: number, text: number): TreeCardSize {
  if (pixels + SAME >= FULL_FROM * text) return 'full'
  if (pixels + SAME >= SMALL_FROM * text) return 'small'
  return pixels + SAME >= FRAME_FROM ? 'mini' : 'dot'
}

/** What leads to somebody who is drawn elsewhere is never a full one. */
export const referenceSize = (size: TreeCardSize) => (size === 'full' ? 'small' : size)

export function referenceWidth(size: TreeCardSize, pixels: number, text: number): number {
  const width = widthOf(size, pixels, text)
  return size === 'mini' || size === 'dot' ? width * REFERENCE : width
}

export function widthOf(size: TreeCardSize, pixels: number, text: number): number {
  if (size === 'full') return FULL_FROM * text - FULL_GUTTER
  if (size === 'small') return Math.min(pixels - SMALL_GUTTER, SMALL_WIDEST * text)
  if (size === 'mini') return Math.min(MINI.widest, Math.max(MINI.least, pixels * MINI.share))
  return Math.max(DOT.least, Math.min(pixels - DOT.gap, DOT.widest))
}

/** Of a person: the same for a whole row. */
export function heightOf(size: TreeCardSize, width: number, full: number, text: number): number {
  if (size === 'full') return full
  if (size === 'small') return smallHeight(text)
  return size === 'mini' ? Math.max(TARGET, width) : width
}

/**
 * Across the circle, which stands at the top of what somebody has; alone in the middle of it.
 * `isLesser` is for a face with two lines under it where the others have one: a reference,
 * and the ring of somebody who is missing.
 */
export function faceOf(size: TreeCardSize, width: number, isLesser = false): number {
  if (size === 'full') return FULL_FACE
  if (size === 'small') return isLesser ? LESSER_FACE : SMALL_FACE
  return width
}

const smallHeight = (text: number) => SMALL_FACE + UNDER_FACE + LINE * text

/** Of what leads to the generations that are not drawn: a pill, or a word from afar. */
export function edgeHeight(size: TreeCardSize, text: number): number {
  return size === 'full' || size === 'small' ? Math.max(TARGET, 8 + LINE * text) : LINE * text
}

/** The least pixels for one room with which the focus still has its name. */
export function focusFrom(text: number): number {
  return Math.min(SMALL_FROM, FOCUS_FROM * text)
}

/** The least with which a focus alone, with the most room beside it, has all of its name. */
const focusFullFrom = (text: number) => Math.max(SMALL_FROM * 0.98, (FOCUS.least * text) / 3)

/** Of the focus: whole and with its name from much farther than the others. */
export function focusSize(half: number, zoom: number, text: number): TreeCardSize {
  if (zoom >= SMALL_FROM * 0.98 && 2 * half * zoom >= FOCUS.least * text) return 'full'
  if (zoom >= focusFrom(text)) return 'small'
  return zoom >= FRAME_FROM / 2 ? 'mini' : 'dot'
}

export function focusBox(size: TreeCardSize, half: number, zoom: number, text: number) {
  if (size === 'full' || size === 'small') {
    return Math.min(FOCUS.widest * text, 2 * half * zoom - SMALL_GUTTER / 2)
  }
  return size === 'mini' ? Math.min(MINI.widest, zoom * 1.1) : DOT.widest
}

export function focusFace(size: TreeCardSize, width: number): number {
  if (size === 'full') return FOCUS.face
  return size === 'small' ? FOCUS.small : width
}

export const smallFocusHeight = (text: number) => FOCUS.small + UNDER_FACE + LINE * text

export function focusHeight({ name, lines }: TreeMark, text: number): number {
  const names = linesOf(name, Math.floor(FOCUS.least / NAME_LETTER))
  const words = names * NAME_LINE + Math.max(1, lines.length) * LINE
  return FOCUS.face + UNDER_FACE + words * text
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

/** The first of the short names that fits in one line under a small face. */
export function fittingName(names: readonly string[], width: number, text: number): string {
  const letters = (width - 4) / (CAPTION_LETTER * text)
  return names.find((name) => name.length <= letters) ?? names.at(-1) ?? ''
}
