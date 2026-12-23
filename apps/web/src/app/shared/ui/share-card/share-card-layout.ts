import { isPlainNumber } from '../text/plain-number'
import {
  drawnTexts,
  layoutDrawing,
  type DrawnCard,
  type ShareCardDrawing,
} from './share-card-drawing'
import type {
  CardArea,
  CardBox,
  CardFont,
  CardLayout,
  CardRing,
  CardRun,
  MeasureText,
} from './share-card-marks'
import { firstFit, place, shorten, wrap, type Paragraph } from './share-card-text'

/** What a card says, already in words. */
export interface ShareCardContent {
  headline: string
  /** Has to be in one of the lines as well. */
  figure: string | null
  /** In the place of the figure, and as large as the words leave it. */
  drawing?: ShareCardDrawing
  /** The first one leads. */
  lines: readonly string[]
  /** Says what this is. */
  origin: string
}

/** 4:5 for a chat or a feed, the tallest image a messenger shows whole; 9:16 for a story. */
export type CardFormat = 'post' | 'story'

export const CARD_WIDTH = 1080
/** Nothing but paper outside: messengers round and cut the corners. */
export const CARD_SAFE_AREA = 48

/**
 * `top` and `bottom` are where the content begins and ends. A story has the name of who
 * sends it over the first 250 pixels and the answer box over the last 340.
 */
export const CARD_FORMATS: Record<CardFormat, { height: number; top: number; bottom: number }> = {
  post: { height: 1350, top: 128, bottom: 1222 },
  story: { height: 1920, top: 250, bottom: 1580 },
}

const NEATLINE = 16
const NEATLINE_EDGE = 3
/** The marks of the neatline are about this long, in even numbers. */
const NEATLINE_MARK = 54
/** Of the content, on both sides. */
const MARGIN = 128
const WIDTH = CARD_WIDTH - 2 * MARGIN

const HEADLINE_SIZES = [46, 42, 38, 34] as const
const ORIGIN_SIZES = [40, 34] as const
/** Largest first. Everything steps down together, so the parts keep their proportion. */
const BODY_STEPS = [
  { figure: 300, first: 78, second: 44 },
  { figure: 260, first: 70, second: 42 },
  { figure: 220, first: 62, second: 40 },
  { figure: 190, first: 56, second: 38 },
  { figure: 160, first: 50, second: 36 },
  { figure: 130, first: 44, second: 34 },
  { figure: 110, first: 40, second: 32 },
  { figure: 90, first: 36, second: 30 },
  { figure: 72, first: 32, second: 28 },
] as const
/** A story has room for more. */
const WORD_STEPS = {
  post: BODY_STEPS,
  story: [{ figure: 360, first: 92, second: 52 }, ...BODY_STEPS],
}
/** Under a drawing the sentence is a caption, and the drawing leads. */
const CAPTION_STEPS = {
  post: BODY_STEPS.slice(4),
  story: BODY_STEPS.slice(2),
}
/** A figure gets smaller to stay in one line, down to here; then it takes two. */
const SMALLEST_FIGURE_IN_A_LINE = 130
const MOST_LINES = { headline: 2, figure: 2, origin: 2 }

const LINE_HEIGHT = { headline: 1.2, figure: 0.95, first: 1.26, second: 1.35, footer: 1.25 }
/** Between the parts of the body, and around it. */
const GAP = 36
/** Between the sentences under a drawing. */
const CAPTION_GAP = 14
const EMBLEM = 46

/** Characters that every text of a card has room for. */
const SHORTEST_CUT = 12

/**
 * Where everything goes, for any text: words wrap whole, and the sizes step
 * down until it fits. What does not even fit at the smallest ones is shortened with an
 * ellipsis: the names of a list before the sentences, the longest text first and no more
 * than it takes. `null` only for a drawing of nothing.
 */
export function layoutShareCard(
  content: ShareCardContent,
  measure: MeasureText,
  format: CardFormat = 'post'
): CardLayout | null {
  const tryWith = (one: ShareCardContent) => layoutWhole(one, measure, format)
  return (
    tryWith(content) ??
    firstThatFits([content.figure ?? '', ...namesOf(content)], (most) =>
      tryWith(withNamesCut(content, most))
    ) ??
    firstThatFits([content.headline, ...content.lines, content.origin], (most) =>
      tryWith(withSentencesCut(withNamesCut(content, SHORTEST_CUT), most))
    )
  )
}

/** Tries shorter and shorter texts, from the length of the longest one down. */
function firstThatFits(
  texts: readonly string[],
  attempt: (most: number) => CardLayout | null
): CardLayout | null {
  let most = Math.max(0, ...texts.map((text) => text.length))
  while (most > SHORTEST_CUT) {
    most = Math.max(SHORTEST_CUT, Math.floor(most * 0.9))
    const layout = attempt(most)
    if (layout !== null) return layout
  }
  return null
}

function namesOf({ drawing }: ShareCardContent): string[] {
  return drawing?.kind === 'ledger' ? drawnTexts(drawing) : []
}

/** Of the figure too: it is a name when a surname or a trade is what the card counts. */
function withNamesCut(whole: ShareCardContent, most: number): ShareCardContent {
  const content = { ...whole, figure: whole.figure && shorten(whole.figure, most) }
  const { drawing } = content
  if (drawing?.kind !== 'ledger') return content
  const entries = drawing.entries.map((entry) => ({ ...entry, text: shorten(entry.text, most) }))
  return { ...content, drawing: { ...drawing, entries } }
}

function withSentencesCut(content: ShareCardContent, most: number): ShareCardContent {
  return {
    ...content,
    headline: shorten(content.headline, most),
    lines: content.lines.map((line) => shorten(line, most)),
    origin: shorten(content.origin, most),
  }
}

/** `null` when some text does not fit. */
function layoutWhole(
  content: ShareCardContent,
  measure: MeasureText,
  format: CardFormat
): CardLayout | null {
  const { height, top, bottom } = CARD_FORMATS[format]
  const headline = firstFit(HEADLINE_SIZES, MOST_LINES.headline, content.headline, WIDTH, measure, {
    face: 'interface',
    weight: 600,
  })
  const footer = layoutFooter(content, bottom, measure)
  if (headline === null || footer === null) return null

  const headed = place(headline, MARGIN, top + 4 + 22, LINE_HEIGHT.headline, 'ink-2')
  const from = headed.bottom + GAP
  const room = { x: MARGIN, y: from, width: WIDTH, height: footer.top - GAP - from }
  const body = content.drawing
    ? layoutDrawn(content.drawing, content.lines, room, measure, format)
    : layoutBody(content, room, measure, format)
  if (body === null) return null
  return {
    runs: [...headed.runs, ...body.runs, ...footer.runs],
    boxes: [
      { x: 0, y: 0, width: CARD_WIDTH, height, tone: 'surface-0' },
      ...neatline(height),
      { x: MARGIN, y: top, width: WIDTH, height: 4, tone: 'ink-1' },
      { x: MARGIN, y: footer.top, width: WIDTH, height: 2, tone: 'hairline' },
      ...body.boxes,
    ],
    shapes: body.shapes,
    rings: [...body.rings, ...emblem(bottom)],
  }
}

/** The figure and the sentences, in the middle of the room. */
function layoutBody(
  { figure, lines }: ShareCardContent,
  room: CardArea,
  measure: MeasureText,
  format: CardFormat
): DrawnCard | null {
  const steps = WORD_STEPS[format]
  for (const [at, step] of steps.entries()) {
    const isLast = at === steps.length - 1
    const number = figure === null ? null : fitFigure(figure, step.figure, measure, isLast)
    if (figure !== null && number === null) continue
    const texts = fitLines(lines, step, measure, isLast)
    if (texts === null) continue
    const parts = [
      ...(number ? [{ ...number, height: LINE_HEIGHT.figure, tone: 'ink-1' as const }] : []),
      ...texts,
    ]
    const height = heightOf(parts, GAP)
    if (height > room.height) continue
    const runs = stack(parts, room.y + (room.height - height) / 2, GAP)
    return { runs, boxes: [], shapes: [], rings: [] }
  }
  return null
}

/** The drawing and the sentences under it, in the middle of the room. */
function layoutDrawn(
  drawing: ShareCardDrawing,
  lines: readonly string[],
  room: CardArea,
  measure: MeasureText,
  format: CardFormat
): DrawnCard | null {
  // A line of descent is a small ornament: there the words lead.
  const steps = drawing.kind === 'steps' ? WORD_STEPS[format] : CAPTION_STEPS[format]
  for (const [at, step] of steps.entries()) {
    const texts = fitLines(lines, step, measure, at === steps.length - 1)
    if (texts === null) continue
    const words = heightOf(texts, CAPTION_GAP)
    const free = { ...room, height: room.height - words - GAP }
    const drawn = layoutDrawing(drawing, free, measure)
    if (drawn === null) continue
    const spare = (free.height - drawn.height) / 2
    const { runs, boxes, shapes, rings } = drawn.at(room.x, room.y + spare)
    const said = stack(texts, room.y + spare + drawn.height + GAP, CAPTION_GAP)
    return { runs: [...runs, ...said], boxes, shapes, rings }
  }
  return null
}

interface Part extends Paragraph {
  /** Of a line, for each pixel of the font. */
  height: number
  tone: CardRun['tone']
}

/** The sentences at one step; `null` when a word is too long for a line. */
function fitLines(
  lines: readonly string[],
  step: { first: number; second: number },
  measure: MeasureText,
  mayBreak: boolean
): Part[] | null {
  const parts: Part[] = []
  for (const [index, text] of lines.entries()) {
    const leads = index === 0
    const font: CardFont = leads
      ? { face: 'display', weight: 400, size: step.first }
      : { face: 'interface', weight: 400, size: step.second }
    const wrapped = wrap(text, WIDTH, (part) => measure(part, font, false), mayBreak)
    if (wrapped === null) return null
    parts.push({
      ...{ lines: wrapped, font, tabular: false },
      height: leads ? LINE_HEIGHT.first : LINE_HEIGHT.second,
      tone: leads ? 'ink-1' : 'ink-2',
    })
  }
  return parts
}

function heightOf(parts: readonly Part[], gap: number): number {
  const lines = parts.reduce(
    (sum, part) => sum + part.lines.length * part.font.size * part.height,
    0
  )
  return lines + gap * Math.max(0, parts.length - 1)
}

/** One under the other, from `top` down. */
function stack(parts: readonly Part[], top: number, gap: number): CardRun[] {
  let y = top
  return parts.flatMap((part) => {
    const placed = place(part, MARGIN, y, part.height, part.tone)
    y = placed.bottom + gap
    return placed.runs
  })
}

/** A year or a long count. In a shorter number the equal cells only look like gaps. */
function isTabular(text: string): boolean {
  return isPlainNumber(text) && text.replace(/\D/g, '').length >= 4
}

/** In one line if it can be, however long the number is in words. */
function fitFigure(
  text: string,
  largest: number,
  measure: MeasureText,
  mayBreak: boolean
): Paragraph | null {
  const tabular = isTabular(text)
  const fontOf = (size: number): CardFont => ({ face: 'display', weight: 500, size })
  const smallest = Math.min(largest, SMALLEST_FIGURE_IN_A_LINE)
  for (let size = largest; size >= smallest; size -= 10) {
    if (measure(text, fontOf(size), tabular) <= WIDTH) {
      return { lines: [text], font: fontOf(size), tabular }
    }
  }
  const font = fontOf(smallest)
  const lines = wrap(text, WIDTH, (part) => measure(part, font, tabular), mayBreak)
  return lines && lines.length <= MOST_LINES.figure ? { lines, font, tabular } : null
}

function layoutFooter(
  { origin }: ShareCardContent,
  bottom: number,
  measure: MeasureText
): { runs: CardRun[]; top: number } | null {
  const width = WIDTH - 2 * EMBLEM - GAP
  const words = firstFit(ORIGIN_SIZES, MOST_LINES.origin, origin, width, measure, {
    face: 'interface',
    weight: 500,
  })
  if (words === null) return null
  const text = words.lines.length * words.font.size * LINE_HEIGHT.footer
  const height = Math.max(2 * EMBLEM, text)
  // Level with the middle of the emblem.
  const { runs } = place(words, MARGIN, bottom - (height + text) / 2, LINE_HEIGHT.footer, 'ink-2')
  return { runs, top: bottom - height - GAP * 0.75 }
}

/** The scale border of an old map, on the edge of the safe area. */
function neatline(cardHeight: number): CardBox[] {
  const [left, top] = [CARD_SAFE_AREA, CARD_SAFE_AREA]
  const [width, height] = [CARD_WIDTH - 2 * left, cardHeight - 2 * top]
  const frame = (inset: number, line: number): CardBox[] => {
    const [x, y, w, h] = [left + inset, top + inset, width - 2 * inset, height - 2 * inset]
    return [
      { x, y, width: w, height: line, tone: 'ink-1' },
      { x, y: y + h - line, width: w, height: line, tone: 'ink-1' },
      { x, y, width: line, height: h, tone: 'ink-1' },
      { x: x + w - line, y, width: line, height: h, tone: 'ink-1' },
    ]
  }
  // Even counts: the marks of opposite corners alternate, as on a map.
  const marks = (length: number) => {
    const pairs = Math.round(length / NEATLINE_MARK / 2)
    const size = length / pairs / 2
    return Array.from({ length: pairs }, (_, at) => ({ from: at * 2 * size, size }))
  }
  return [
    ...frame(0, NEATLINE_EDGE),
    ...frame(NEATLINE, 2),
    ...marks(width).flatMap(({ from, size }): CardBox[] => [
      { x: left + from, y: top, width: size, height: NEATLINE, tone: 'ink-1' },
      {
        ...{ x: left + from + size, y: top + height - NEATLINE },
        ...{ width: size, height: NEATLINE, tone: 'ink-1' },
      },
    ]),
    ...marks(height).flatMap(({ from, size }): CardBox[] => [
      { x: left, y: top + from, width: NEATLINE, height: size, tone: 'ink-1' },
      {
        ...{ x: left + width - NEATLINE, y: top + from + size },
        ...{ width: NEATLINE, height: size, tone: 'ink-1' },
      },
    ]),
  ]
}

/** The mouth of the river, seen from above. In ink: red is for what can be tapped. */
function emblem(bottom: number): CardRing[] {
  const [x, y] = [CARD_WIDTH - MARGIN - EMBLEM, bottom - EMBLEM]
  return [
    { x, y, radius: 7, line: null },
    { x, y, radius: 17, line: 3 },
    { x, y, radius: 30, line: 2 },
    { x, y, radius: EMBLEM - 1, line: 1.5 },
  ]
}
