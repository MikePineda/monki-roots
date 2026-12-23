import type { PlacedDrawing } from './share-card-drawing'
import type { CardArea, CardRing, CardShape } from './share-card-marks'

/** Smaller than this, the stars are a stain. */
const SMALLEST = 420
/** The drawing comes in thousandths of the way from the pole to the rim. */
const RIM = 1000
/** Pixels from the middle of a star to its edge, from the brightest to the faintest. */
const STAR_SIZES = [7, 5, 3.6, 2.4, 1.4] as const
const RIM_LINE = 3

/** Where the stars are, and which one each hangs from; -1 for the pole, which comes first. */
export interface CardSkyDrawing {
  x: ArrayLike<number>
  y: ArrayLike<number>
  hangsFrom: ArrayLike<number>
  /** From 1, the brightest, to 5. */
  magnitudes: ArrayLike<number>
}

/** The star chart of the app in one ink. A star has a place and a size, and nothing else to tell. */
export function layoutSky(
  { x, y, hangsFrom, magnitudes }: CardSkyDrawing,
  room: Pick<CardArea, 'width' | 'height'>
): PlacedDrawing | null {
  const size = Math.min(room.width, room.height)
  if (size < SMALLEST) return null
  const scale = (size / 2 - RIM_LINE) / RIM
  const lines: string[] = []
  const stars: string[][] = STAR_SIZES.map(() => [])
  for (let star = 1; star < x.length; star++) {
    const child = hangsFrom[star]
    lines.push(`M${x[child]} ${y[child]}L${x[star]} ${y[star]}`)
    const at = magnitudes[star] - 1
    // Thousands of stars are one path: a tenth of a thousandth is far under a pixel.
    const radius = Math.round((STAR_SIZES[at] / scale) * 10) / 10
    const across = `${radius} ${radius} 0 1 0`
    stars[at].push(
      `M${x[star] - radius} ${y[star]}a${across} ${2 * radius} 0a${across} ${-2 * radius} 0Z`
    )
  }
  return {
    height: size,
    at: (left, top) => {
      const middle = { x: left + room.width / 2, y: top + size / 2 }
      const shape = (path: string[], style: Partial<CardShape>): CardShape[] =>
        path.length === 0 ? [] : [{ path: path.join(''), ...middle, scale, ...style }]
      const pole = (radius: number, line: number | null): CardRing => ({ ...middle, radius, line })
      return {
        ...{ runs: [], boxes: [] },
        shapes: [
          ...shape(lines, { line: { tone: 'ramp-3', width: 1.2 } }),
          ...stars.flatMap((path) => shape(path, { fill: 'ink-1' })),
        ],
        rings: [
          pole(RIM * scale, RIM_LINE),
          pole((RIM - 18) * scale, 1.5),
          { ...pole(15, null), tone: 'surface-0' },
          pole(14, 2.5),
          pole(7, null),
        ],
      }
    },
  }
}
