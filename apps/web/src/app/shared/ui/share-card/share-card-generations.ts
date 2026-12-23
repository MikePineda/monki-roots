import type { CardBar, PlacedDrawing } from './share-card-drawing'
import type { CardArea, CardBox, CardRun, MeasureText } from './share-card-marks'
import { firstFit, place, type Paragraph } from './share-card-text'

const ROW = { smallest: 48, tallest: 92 }
const SIZES = [36, 34, 32, 30, 28, 26, 24, 22, 20] as const
const BETWEEN = 24

/** One bar under the other, each with its name and its count on top. */
export function layoutGenerations(
  rows: readonly CardBar[],
  room: Pick<CardArea, 'width' | 'height'>,
  measure: MeasureText
): PlacedDrawing | null {
  if (rows.length === 0) return null
  const row = Math.min(ROW.tallest, room.height / rows.length)
  if (row < ROW.smallest) return null
  const bar = Math.round(row * 0.2)
  const texts = fitRows(rows, row, room.width, measure)
  if (texts === null) return null
  return {
    height: row * rows.length,
    at: (left, top) => {
      const runs: CardRun[] = []
      const boxes: CardBox[] = []
      for (const [at, { share, isChosen }] of rows.entries()) {
        const { label, count } = texts[at]
        const y = top + at * row
        const tone = isChosen ? 'ink-1' : 'ink-2'
        runs.push(
          ...place(label, left, y, 1.2, tone).runs,
          ...place(count, left, y, 1.2, tone).runs.map((run) => ({
            ...run,
            x: left + room.width - measure(run.text, run.font, false),
          }))
        )
        const under = y + label.font.size * 1.2 + 3
        boxes.push(
          { x: left, y: under, width: room.width, height: bar, tone: 'surface-2' },
          {
            ...{ x: left, y: under, height: bar, tone: isChosen ? 'ink-1' : 'ramp-3' },
            width: Math.max(3, share * room.width),
          }
        )
      }
      return { runs, boxes, shapes: [], rings: [] }
    },
  }
}

/** Every row in one size, each text on one line. */
function fitRows(
  rows: readonly CardBar[],
  row: number,
  width: number,
  measure: MeasureText
): { label: Paragraph; count: Paragraph }[] | null {
  for (const size of SIZES) {
    if (size * 1.2 + row * 0.2 + 8 > row) continue
    const texts = rows.map(({ label, count, isChosen }) => {
      const weight = isChosen ? 600 : 400
      const said = firstFit([size], 1, count, width, measure, { face: 'interface', weight })
      if (said === null || said.lines.length > 1) return null
      const free = width - BETWEEN - measure(count, said.font, false)
      const named = firstFit([size], 1, label, free, measure, { face: 'interface', weight })
      return named === null || named.lines.length > 1 ? null : { label: named, count: said }
    })
    if (texts.every((text) => text !== null)) return texts
  }
  return null
}
