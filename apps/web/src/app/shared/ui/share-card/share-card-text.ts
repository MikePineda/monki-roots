import type { CardFont, CardRun, CardTone, MeasureText } from './share-card-marks'

/** A long heading or name takes these many more rather than none. */
const MORE_LINES_AT_THE_SMALLEST = 2
/** Where the baseline is, from the top of a line of text. */
const BASELINE = 0.78

/** A text in lines that fit, at the size where they do. */
export interface Paragraph {
  lines: string[]
  font: CardFont
  tabular: boolean
}

/** The largest size at which a text takes few enough lines; at the smallest one there is more room, and a word may break. */
export function firstFit(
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

/** The first characters, and an ellipsis where the rest was. */
export function shorten(text: string, most: number): string {
  const characters = charactersOf(text)
  return characters.length <= most ? text : `${characters.slice(0, most).join('').trimEnd()}…`
}

/** As a reader counts them: an accent stays on its letter. */
function charactersOf(word: string): string[] {
  return Array.from(new Intl.Segmenter().segment(word), ({ segment }) => segment)
}

export function place(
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
