import type { TreeMark } from './family-tree-marks'

/** A face with the whole name, one with the given name, the face alone, or a dot. */
export type TreeCardSize = 'full' | 'small' | 'mini' | 'dot'

/** Pixels across that a person needs for each size; the first two at the normal size of text. */
export const FULL_FROM = 164
export const SMALL_FROM = 84
/** The focus has its name from much farther away: it is always told apart. */
const FOCUS_FROM = 42
/**
 * The nearest family, from the children to the grandparents, has its names from much farther
 * away than the generations over it: it is what the drawing is opened for. Its face is as
 * large as the row leaves it, over one line of words.
 */
const NEAR = { from: 52, least: 34, clear: 8 }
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
const FOCUS = { face: 84, small: 36, over: 8, widest: 220, least: 150 }
export const ACTION = 44
/** Of a row that has only ways to what is not drawn, in rooms. */
const EDGES = 0.7
/** Between a name and the face under it. */
const CLEAR = { full: 36, small: 20, mini: 6 }
/** The same in the nearest family, whose rows are as low as they can be. */
const NEAR_MINI = 2

/** What every card of a row has, in its own rooms. */
export interface RowHeights {
  /** From the foot of the row to the one above it, or to what hangs from that one. */
  tall: number
  /** Below the foot, for what a card offers besides itself. */
  hang: number
  /** Pixels of a full card. */
  full: number
  /** Pixels across from which its cards are full. */
  fullFrom: number
  /** The same of the focus, in the row that has it. */
  focusFullFrom: number
}

/** What a row has of its own, whatever the zoom is. */
export interface RowSizes extends RowHeights {
  /** The room of each card. */
  room: number
  /** From the middle of one to the middle of the next, in rooms: more for the nearest family. */
  apart: number
  /** Whether it is one of the nearest family, which has names from farther away. */
  isNear: boolean
}

/** Pixels of each person of a row. */
export interface PersonSize {
  size: TreeCardSize
  width: number
  height: number
  face: number
}

/** Whoever has a face, or a ring in the place of one. */
const hasFace = ({ kind, missing }: TreeMark) =>
  kind === 'person' || kind === 'reference' || missing === true

/**
 * How high the rows have to be so that nobody, at any zoom, reaches the next one. Worked out
 * from the names, which nothing measures, and the same with a portrait or without.
 *
 * The nearest family has rows as low as a given name under a face allows, so that a phone
 * has all of it with names. A whole name that needs more height waits until one is so near
 * that the row has it.
 */
export function cardHeights(
  spots: readonly { mark: TreeMark; row: number }[],
  text: number,
  isNear: (row: number) => boolean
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
      own.focus = focusHeight(mark, text) + CLEAR.small * text
    }
  }
  const far = Math.max(
    (smallHeight(text) + CLEAR.small * text) / (SMALL_FROM * text),
    (TARGET + CLEAR.mini) / FRAME_FROM
  )
  const near = Math.max(
    (nearHeight(NEAR.least, text) + NEAR.clear) / nameFrom(text),
    (TARGET + NEAR_MINI) / FRAME_FROM
  )
  const ofFocus = (smallFocusHeight(FOCUS.small, text) + NEAR.clear) / focusFrom(text)
  return new Map(
    [...rows].map(([row, { full, actions, focus }]) => {
      // Nobody in it: only what leads farther up.
      const least = { fullFrom: FULL_FROM * text, focusFullFrom: 0 }
      if (full === 0) return [row, { ...least, tall: EDGES, full, hang: 0 }]
      const whole = full + CLEAR.full * text
      const tall = isNear(row)
        ? Math.max(near, focus === 0 ? 0 : ofFocus)
        : Math.max(far, whole / least.fullFrom)
      // The focus offers it from nearer than the others do.
      const from = focus === 0 ? FULL_FROM * text : SMALL_FROM
      return [
        row,
        {
          ...{ tall, full, hang: (actions * ACTION) / from },
          fullFrom: Math.max(least.fullFrom, whole / tall),
          focusFullFrom: focus === 0 ? 0 : Math.max(focusWidthFrom(text), focus / tall),
        },
      ]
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

/** The least pixels for one room with which the nearest family has its names. */
export const nameFrom = (text: number) => NEAR.from * text

/** What a person of that row is, and how large. */
export function personSize(row: RowSizes, zoom: number, text: number): PersonSize {
  const pixels = row.room * zoom
  const byWidth = sizeOf(pixels, text)
  const isLow = byWidth === 'full' && pixels + SAME < row.fullFrom
  const own = isLow ? 'small' : byWidth
  const isNamed = row.isNear && own !== 'full' && pixels + SAME >= nameFrom(text)
  if (!isNamed) {
    const width = widthOf(own, pixels, text)
    return {
      size: own,
      width,
      height: heightOf(own, width, row.full, text),
      face: faceOf(own, width),
    }
  }
  const face = nearFace(row.tall * pixels, text)
  const width = widthOf('small', row.apart * zoom, text)
  return { size: 'small', width, height: nearHeight(face, text), face }
}

const nearHeight = (face: number, text: number) => face + UNDER_FACE + LINE * text

/** As large as the row leaves it, and never larger than that of any other name. */
const nearFace = (tall: number, text: number) =>
  Math.min(SMALL_FACE, Math.max(NEAR.least, tall - NEAR.clear - nearHeight(0, text)))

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
const focusWidthFrom = (text: number) => Math.max(SMALL_FROM * 0.98, (FOCUS.least * text) / 3)

/** Of the focus: whole and with its name from much farther than the others. */
export function focusSize(
  half: number,
  zoom: number,
  text: number,
  fullFrom = SMALL_FROM * 0.98
): TreeCardSize {
  if (zoom + SAME >= fullFrom && 2 * half * zoom >= FOCUS.least * text) return 'full'
  if (zoom >= focusFrom(text)) return 'small'
  return zoom >= FRAME_FROM / 2 ? 'mini' : 'dot'
}

export function focusBox(size: TreeCardSize, half: number, zoom: number, text: number) {
  if (size === 'full' || size === 'small') {
    return Math.min(FOCUS.widest * text, 2 * half * zoom - SMALL_GUTTER / 2)
  }
  return size === 'mini' ? Math.min(MINI.widest, zoom * 1.1) : DOT.widest
}

/** Among the others with their names it is still the largest. */
export function focusFace(size: TreeCardSize, width: number, others = 0): number {
  if (size === 'full') return FOCUS.face
  return size === 'small' ? Math.max(FOCUS.small, others + FOCUS.over) : width
}

export const smallFocusHeight = (face: number, text: number) => nearHeight(face, text)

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

/** Fewer letters than these of a name say less than its initials. */
const LEAST_LETTERS = 4

/**
 * The first of the short names that fits in one line under a small face. The last ones are
 * initials: a given name that is too long is cut before they take its place.
 */
export function fittingName(names: readonly string[], width: number, text: number): string {
  const letters = Math.floor((width - 4) / (CAPTION_LETTER * text))
  const written = names.length > 1 ? names.slice(0, -1) : names
  const whole = written.find((name) => name.length <= letters)
  if (whole !== undefined) return whole
  const given = names.length > 1 ? written.at(-1)! : ''
  if (given !== '' && letters > LEAST_LETTERS)
    return `${[...given].slice(0, letters - 1).join('')}…`
  return names.at(-1) ?? ''
}
