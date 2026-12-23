import { arcAt, CENTRE_RADIUS, FAN_SIZE, sectorPath } from '../fan/fan-geometry'
import type { PlacedDrawing } from './share-card-drawing'
import type { CardArea, CardShape } from './share-card-marks'

/** Smaller than this, the last ring is a smudge. */
const SMALLEST = 420

/** The paper between the centre and the first ring is as wide as a line. */
const CENTRE_FILLED = 0.94

/** The fan of the app in one ink: a place is filled or it is empty. */
export function layoutFan(
  { generations, known }: { generations: number; known: readonly number[] },
  room: Pick<CardArea, 'width' | 'height'>
): PlacedDrawing | null {
  const size = Math.min(room.width, room.height)
  if (size < SMALLEST) return null
  // The rings that are left out leave their room to the others.
  const { outer } = arcAt(2 ** generations)
  const scale = (size / 2 - 1) / outer
  const filled = new Set(known)
  const places = Array.from({ length: 2 ** (generations + 1) - 2 }, (_, at) => at + 2)
  return {
    height: size,
    at: (left, top) => {
      const middle = { x: left + room.width / 2, y: top + size / 2 }
      const origin = {
        ...{ x: middle.x - (FAN_SIZE / 2) * scale, y: middle.y - (FAN_SIZE / 2) * scale, scale },
      }
      const sector = (position: number): CardShape => ({
        ...{ ...origin, path: sectorPath(arcAt(position)) },
        ...(filled.has(position)
          ? { fill: 'ink-1', line: { tone: 'surface-0', width: 2 } }
          : { line: { tone: 'hairline', width: 1.5 } }),
      })
      const centre = CENTRE_RADIUS * scale
      return {
        ...{ runs: [], boxes: [] },
        // The empty ones first: their line never cuts a filled one.
        shapes: [
          ...places.filter((position) => !filled.has(position)),
          ...places.filter((position) => filled.has(position)),
        ].map(sector),
        // Whoever sends it, in ink like everybody recorded: white is for an empty place.
        rings: [{ ...middle, radius: centre * CENTRE_FILLED, line: null }],
      }
    },
  }
}
