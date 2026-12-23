import type { CardBar, PlacedDrawing } from './share-card-drawing'
import type { CardArea, CardBox, CardRun, MeasureText } from './share-card-marks'
import { firstFit, place, type Paragraph } from './share-card-text'

const SMALLEST = 340
const TALLEST = 760
/** The count of a period is over its bar, and its years are under it. */
const COUNT = { sizes: [40, 36, 32, 28, 24], height: 1.2 }
const LABEL = { sizes: [26, 24, 22, 20], height: 1.2, gap: 12 }
const GAP = 14
/** A bar of nobody is still a line on the ground. */
const LEAST_BAR = 3

/** Bars side by side, the chosen one in full ink. */
export function layoutPeriods(
  bars: readonly CardBar[],
  room: Pick<CardArea, 'width' | 'height'>,
  measure: MeasureText
): PlacedDrawing | null {
  const height = Math.min(room.height, TALLEST)
  if (height < SMALLEST || bars.length === 0) return null
  const cell = room.width / Math.max(4, bars.length)
  // All of them in the size of the longest one.
  const labels = sameSize(LABEL.sizes, (sizes) =>
    bars.map(({ label }) =>
      firstFit(sizes, 2, label, cell - 8, measure, { face: 'interface', weight: 500 })
    )
  )
  const counts = sameSize(COUNT.sizes, (sizes) =>
    bars.map(({ count }) =>
      firstFit(sizes, 1, count, cell - 8, measure, { face: 'display', weight: 500 })
    )
  )
  if (labels === null || counts === null) return null
  const under = Math.max(...labels.map((label) => heightOf(label, LABEL.height))) + LABEL.gap
  const over = Math.max(...counts.map((count) => heightOf(count, COUNT.height))) + 6
  const tallest = height - under - over
  if (tallest < SMALLEST / 3) return null
  return {
    height,
    at: (left, top) => {
      const start = left + (room.width - cell * bars.length) / 2
      const ground = top + over + tallest
      const runs: CardRun[] = []
      const boxes: CardBox[] = [{ x: left, y: ground, width: room.width, height: 3, tone: 'ink-1' }]
      for (const [at, { share, isChosen }] of bars.entries()) {
        const x = start + at * cell
        const tall = Math.max(LEAST_BAR, share * tallest)
        const tone = isChosen ? 'ink-1' : 'ramp-2'
        boxes.push({ x: x + GAP / 2, y: ground - tall, width: cell - GAP, height: tall, tone })
        const middle = (text: Paragraph, y: number, lineHeight: number) => {
          const placed = place(text, x, y, lineHeight, isChosen ? 'ink-1' : 'ink-2')
          for (const run of placed.runs) {
            runs.push({ ...run, x: x + (cell - measure(run.text, run.font, false)) / 2 })
          }
        }
        middle(counts[at], ground - tall - 6 - heightOf(counts[at], COUNT.height), COUNT.height)
        middle(labels[at], ground + LABEL.gap, LABEL.height)
      }
      return { runs, boxes, shapes: [], rings: [] }
    },
  }
}

function heightOf({ lines, font }: Paragraph, lineHeight: number): number {
  return lines.length * font.size * lineHeight
}

/** The largest size at which every text fits. */
function sameSize(
  sizes: readonly number[],
  fit: (sizes: readonly number[]) => (Paragraph | null)[]
): Paragraph[] | null {
  const first = fit(sizes)
  if (first.some((text) => text === null)) return null
  const smallest = Math.min(...(first as Paragraph[]).map(({ font }) => font.size))
  const texts = fit(sizes.filter((size) => size <= smallest))
  return texts.some((text) => text === null) ? null : (texts as Paragraph[])
}
