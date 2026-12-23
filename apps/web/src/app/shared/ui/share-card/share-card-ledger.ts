import type { CardLedgerEntry, PlacedDrawing } from './share-card-drawing'
import type { CardArea, CardBox, CardFont, CardRun, MeasureText } from './share-card-marks'
import { place, wrap } from './share-card-text'

/** More entries than this go in two columns. */
const MOST_IN_A_COLUMN = 8
const BETWEEN_COLUMNS = 44
const SIZES = [52, 48, 44, 40, 36, 32, 28, 26, 24] as const
const LINE_HEIGHT = 1.16
/** Between a surname and the lines of the ledger, for each pixel of its size. */
const AIR = 0.2
const LOOSEST_AIR = 0.5
/** The column of the numbers, for each pixel of the size. */
const NUMBER = 1.35

/** A list as in an account book: a number, a name and a line under each. */
export function layoutLedger(
  entries: readonly CardLedgerEntry[],
  room: Pick<CardArea, 'width' | 'height'>,
  measure: MeasureText
): PlacedDrawing | null {
  const columns = entries.length > MOST_IN_A_COLUMN ? 2 : 1
  const inColumn = Math.ceil(entries.length / columns)
  if (inColumn === 0) return null
  const width = (room.width - BETWEEN_COLUMNS * (columns - 1)) / columns
  for (const size of SIZES) {
    const font: CardFont = { face: 'display', weight: 500, size }
    const quiet: CardFont = { face: 'interface', weight: 400, size: Math.round(size * 0.68) }
    const free = width - size * NUMBER
    const rows = entries.map(({ number, text, isMissing }) => {
      const own = isMissing ? quiet : font
      const lines = wrap(text, free, (part) => measure(part, own, false), size === SIZES.at(-1))
      return lines && { number, isMissing, lines, font: own }
    })
    if (rows.some((row) => row === null)) continue
    const texts = rows as NonNullable<(typeof rows)[number]>[]
    // A row is as tall in one column as in the other, so the lines meet across.
    const lineCounts = Array.from({ length: inColumn }, (_, at) =>
      Math.max(
        ...texts.filter((_, index) => index % inColumn === at).map(({ lines }) => lines.length)
      )
    )
    const words = lineCounts.reduce((sum, count) => sum + count * size * LINE_HEIGHT, 0)
    if (words + inColumn * 2 * size * AIR > room.height) continue
    const air = Math.min(size * LOOSEST_AIR, (room.height - words) / inColumn / 2)
    const heights = lineCounts.map((count) => count * size * LINE_HEIGHT + 2 * air)
    const height = heights.reduce((sum, one) => sum + one, 0)
    return {
      height,
      at: (left, top) => {
        const runs: CardRun[] = []
        const boxes: CardBox[] = []
        const small: CardFont = { face: 'interface', weight: 500, size: Math.round(size * 0.56) }
        for (const [index, { number, isMissing, lines, font: own }] of texts.entries()) {
          const at = index % inColumn
          const x = left + Math.floor(index / inColumn) * (width + BETWEEN_COLUMNS)
          const y = top + heights.slice(0, at).reduce((sum, one) => sum + one, 0)
          // On the line of the first word, whatever its size.
          const first = place(
            { lines: [''], font, tabular: false },
            ...([x, y + air, LINE_HEIGHT, 'ink-1'] as const)
          ).runs[0].y
          runs.push(
            { ...{ text: number, x, y: first, font: small, tone: 'ink-2', tabular: false } },
            ...lines.map((text, line): CardRun => ({
              ...{ text, x: x + size * NUMBER, y: first + line * size * LINE_HEIGHT },
              ...{ font: own, tone: isMissing ? 'ink-2' : 'ink-1', tabular: false },
            }))
          )
          boxes.push({ x, y: y + heights[at] - 2, width, height: 2, tone: 'hairline' })
        }
        return { runs, boxes, shapes: [], rings: [] }
      },
    }
  }
  return null
}
