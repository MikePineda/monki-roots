import { isPlainNumber } from '../text/plain-number'

/** What a card says, already in words. */
export interface ShareCardContent {
  headline: string
  /** Has to be in one of the lines as well. */
  figure: string | null
  lines: readonly string[]
  treeName: string | null
  /** Says what this is. */
  origin: string
}

/** The display serif, or the interface sans. */
export type CardFace = 'display' | 'interface'
export interface CardFont {
  face: CardFace
  weight: 400 | 500 | 600
  size: number
}
/** A token, always of the paper theme. */
export type CardTone = 'surface-0' | 'ink-1' | 'ink-2' | 'hairline'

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
/** A ring of the mouth of the river; the one without a line is filled. */
export interface CardRing {
  x: number
  y: number
  radius: number
  line: number | null
}
export interface CardLayout {
  runs: CardRun[]
  boxes: CardBox[]
  rings: CardRing[]
}

/** Width of a text in the units of the card. */
export type MeasureText = (text: string, font: CardFont, tabular: boolean) => number

/** 4:5, the tallest image a messenger shows whole. */
export const CARD_WIDTH = 1080
export const CARD_HEIGHT = 1350
/** Nothing but paper outside: messengers round and cut the corners. */
export const CARD_SAFE_AREA = 48

const NEATLINE = 16
const NEATLINE_EDGE = 3
/** Of the content, on every side. */
const MARGIN = 128
const WIDTH = CARD_WIDTH - 2 * MARGIN
const BOTTOM = CARD_HEIGHT - MARGIN

const HEADLINE_SIZES = [46, 42, 38, 34] as const
const TREE_NAME_SIZES = [46, 40, 34] as const
const ORIGIN_SIZE = 34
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
/** A figure gets smaller to stay in one line, down to here; then it takes two. */
const SMALLEST_FIGURE_IN_A_LINE = 130
const MOST_LINES = { headline: 2, figure: 2, treeName: 2 }
/** A long heading or name takes these many more rather than none. */
const MORE_LINES_AT_THE_SMALLEST = 2

const LINE_HEIGHT = { headline: 1.2, figure: 0.95, first: 1.26, second: 1.35, footer: 1.25 }
/** Where the baseline is, from the top of a line of text. */
const BASELINE = 0.78
/** Between the parts of the body, and around it. */
const GAP = 36
const EMBLEM = 46

/**
 * Where everything goes, for any text: words wrap whole, and the sizes step
 * down until it fits. `null` when it does not even fit at the smallest ones.
 */
export function layoutShareCard(
  content: ShareCardContent,
  measure: MeasureText
): CardLayout | null {
  const headline = firstFit(HEADLINE_SIZES, MOST_LINES.headline, content.headline, WIDTH, measure, {
    face: 'interface',
    weight: 600,
  })
  const footer = layoutFooter(content, measure)
  if (headline === null || footer === null) return null

  const top = MARGIN + 4 + 22
  const headed = place(headline, MARGIN, top, LINE_HEIGHT.headline, 'ink-2')
  const room = { from: headed.bottom + GAP, to: footer.top - GAP }
  const body = layoutBody(content, room, measure)
  if (body === null) return null
  return {
    runs: [...headed.runs, ...body, ...footer.runs],
    boxes: [
      { x: 0, y: 0, width: CARD_WIDTH, height: CARD_HEIGHT, tone: 'surface-0' },
      ...neatline(),
      { x: MARGIN, y: MARGIN, width: WIDTH, height: 4, tone: 'ink-1' },
      { x: MARGIN, y: footer.top, width: WIDTH, height: 2, tone: 'hairline' },
    ],
    rings: emblem(),
  }
}

interface Paragraph {
  lines: string[]
  font: CardFont
  tabular: boolean
}

function layoutBody(
  { figure, lines }: ShareCardContent,
  room: { from: number; to: number },
  measure: MeasureText
): CardRun[] | null {
  for (const [at, step] of BODY_STEPS.entries()) {
    const isLast = at === BODY_STEPS.length - 1
    const number = figure === null ? null : fitFigure(figure, step.figure, measure, isLast)
    if (figure !== null && number === null) continue
    const texts = lines.map((text, index) => {
      const font: CardFont =
        index === 0
          ? { face: 'display', weight: 400, size: step.first }
          : { face: 'interface', weight: 400, size: step.second }
      const wrapped = wrap(text, WIDTH, (part) => measure(part, font, false), isLast)
      return wrapped && { lines: wrapped, font, tabular: false }
    })
    if (texts.some((text) => text === null)) continue

    const parts = [
      ...(number ? [{ ...number, height: LINE_HEIGHT.figure, tone: 'ink-1' as const }] : []),
      ...(texts as Paragraph[]).map((text, index) => ({
        ...text,
        height: index === 0 ? LINE_HEIGHT.first : LINE_HEIGHT.second,
        tone: index === 0 ? ('ink-1' as const) : ('ink-2' as const),
      })),
    ]
    const height =
      parts.reduce((sum, part) => sum + part.lines.length * part.font.size * part.height, 0) +
      GAP * (parts.length - 1)
    if (height > room.to - room.from) continue

    let y = room.from + (room.to - room.from - height) / 2
    return parts.flatMap((part) => {
      const placed = place(part, MARGIN, y, part.height, part.tone)
      y = placed.bottom + GAP
      return placed.runs
    })
  }
  return null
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
  { origin, treeName }: ShareCardContent,
  measure: MeasureText
): { runs: CardRun[]; top: number } | null {
  const width = WIDTH - 2 * EMBLEM - GAP
  const words = firstFit([ORIGIN_SIZE], 2, origin, width, measure, {
    face: 'interface',
    weight: 500,
  })
  const name =
    treeName === null
      ? { lines: [], font: words?.font, tabular: false }
      : firstFit(TREE_NAME_SIZES, MOST_LINES.treeName, treeName, width, measure, {
          face: 'display',
          weight: 500,
        })
  if (words === null || name === null) return null
  const heightOf = (paragraph: Paragraph) =>
    paragraph.lines.length * paragraph.font.size * LINE_HEIGHT.footer
  const parts = [words, ...(name.font ? [name as Paragraph] : [])]
  const height = Math.max(
    2 * EMBLEM,
    parts.map(heightOf).reduce((sum, part) => sum + part)
  )
  const top = BOTTOM - height - GAP * 0.75
  const said = place(words, MARGIN, BOTTOM - height, LINE_HEIGHT.footer, 'ink-2')
  const named = parts[1] && place(parts[1], MARGIN, said.bottom, LINE_HEIGHT.footer, 'ink-1')
  return { runs: [...said.runs, ...(named?.runs ?? [])], top }
}

/** The largest size at which a text takes few enough lines; at the smallest one there is more room, and a word may break. */
function firstFit(
  sizes: readonly number[],
  mostLines: number,
  text: string,
  width: number,
  measure: MeasureText,
  style: Pick<CardFont, 'face' | 'weight'>
): Paragraph | null {
  for (const size of sizes) {
    const font = { ...style, size }
    const isSmallest = size === sizes.at(-1)
    const lines = wrap(text, width, (part) => measure(part, font, false), isSmallest)
    const room = mostLines + (isSmallest ? MORE_LINES_AT_THE_SMALLEST : 0)
    if (lines && lines.length <= room) return { lines, font, tabular: false }
  }
  return null
}

/**
 * Breaks a text between words; spaces that never break, as in "50 a. C.", hold.
 * A word wider than a line gives `null`, unless it `mayBreak`.
 */
export function wrap(
  text: string,
  width: number,
  measure: (text: string) => number,
  mayBreak: boolean
): string[] | null {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/[ \t\r\n]+/).filter((part) => part !== '')) {
    const longer = line === '' ? word : `${line} ${word}`
    if (measure(longer) <= width) {
      line = longer
      continue
    }
    if (line !== '') lines.push(line)
    line = word
    if (measure(word) <= width) continue
    if (!mayBreak) return null
    line = ''
    for (const character of charactersOf(word)) {
      if (line !== '' && measure(line + character) > width) {
        lines.push(line)
        line = ''
      }
      line += character
    }
  }
  return line === '' ? lines : [...lines, line]
}

/** As a reader counts them: an accent stays on its letter. */
function charactersOf(word: string): string[] {
  return Array.from(new Intl.Segmenter().segment(word), ({ segment }) => segment)
}

function place(
  { lines, font, tabular }: Paragraph,
  x: number,
  top: number,
  lineHeight: number,
  tone: CardTone
): { runs: CardRun[]; bottom: number } {
  const step = font.size * lineHeight
  // The room between lines goes above and below the letters alike.
  const baseline = top + (step - font.size) / 2 + font.size * BASELINE
  return {
    runs: lines.map((text, at) => ({ text, x, y: baseline + at * step, font, tone, tabular })),
    bottom: top + lines.length * step,
  }
}

/** The scale border of an old map, on the edge of the safe area. */
function neatline(): CardBox[] {
  const [left, top] = [CARD_SAFE_AREA, CARD_SAFE_AREA]
  const [width, height] = [CARD_WIDTH - 2 * left, CARD_HEIGHT - 2 * top]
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
  const marks = (length: number, count: number) =>
    Array.from({ length: count / 2 }, (_, at) => ({
      from: (at * 2 * length) / count,
      size: length / count,
    }))
  return [
    ...frame(0, NEATLINE_EDGE),
    ...frame(NEATLINE, 2),
    ...marks(width, 18).flatMap(({ from, size }): CardBox[] => [
      { x: left + from, y: top, width: size, height: NEATLINE, tone: 'ink-1' },
      {
        ...{ x: left + from + size, y: top + height - NEATLINE },
        ...{ width: size, height: NEATLINE, tone: 'ink-1' },
      },
    ]),
    ...marks(height, 24).flatMap(({ from, size }): CardBox[] => [
      { x: left, y: top + from, width: NEATLINE, height: size, tone: 'ink-1' },
      {
        ...{ x: left + width - NEATLINE, y: top + from + size },
        ...{ width: NEATLINE, height: size, tone: 'ink-1' },
      },
    ]),
  ]
}

/** The mouth of the river, seen from above. In ink: red is for what can be tapped. */
function emblem(): CardRing[] {
  const [x, y] = [CARD_WIDTH - MARGIN - EMBLEM, BOTTOM - EMBLEM]
  return [
    { x, y, radius: 7, line: null },
    { x, y, radius: 17, line: 3 },
    { x, y, radius: 30, line: 2 },
    { x, y, radius: EMBLEM - 1, line: 1.5 },
  ]
}
