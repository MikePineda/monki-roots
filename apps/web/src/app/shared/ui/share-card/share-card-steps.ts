import type { PlacedDrawing } from './share-card-drawing'
import type { CardArea, CardRing } from './share-card-marks'

const HEIGHT = 72
const END = { radius: 30, line: 4 }
const NODE = 9
/** Closer than this the nodes would touch, and only the line is left. */
const LEAST_STEP = 24

/** A line of descent on its side: from the first person, a node for each one, to the last. */
export function layoutSteps(
  steps: number,
  { width, height }: Pick<CardArea, 'width' | 'height'>
): PlacedDrawing | null {
  if (height < HEIGHT) return null
  return {
    height: HEIGHT,
    at: (left, top) => {
      const y = top + HEIGHT / 2
      const [from, to] = [left + END.radius + 2, left + width - END.radius - 2]
      const step = (to - from) / Math.max(1, steps)
      const between = Array.from({ length: Math.max(0, steps - 1) }, (_, at): CardRing => ({
        ...{ x: from + (at + 1) * step, y, radius: NODE, line: null },
      }))
      const start = from + END.radius
      return {
        ...{ runs: [], shapes: [] },
        boxes: [{ x: start, y: y - 2, width: to - END.radius - start, height: 4, tone: 'ink-1' }],
        rings: [
          { x: from, y, ...END },
          { x: from, y, radius: 12, line: null },
          ...(step < LEAST_STEP
            ? []
            : between.filter(({ x }) => x > start + NODE && x < to - END.radius - NODE)),
          { x: to, y, ...END },
        ],
      }
    },
  }
}
