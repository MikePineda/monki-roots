/** The drawing is a square of this side, in user units: about the pixels of a small phone. */
export const FAN_SIZE = 360
const MIDDLE = FAN_SIZE / 2

/** Where each ring ends, from the centre out. The first rings hold text; the last ones are thin. */
const RADII = [26, 50, 76, 99, 121, 141, 160, 178]
/** Generations that fit in the drawing. */
export const FAN_GENERATIONS = RADII.length - 1
export const CENTRE_RADIUS = RADII[0]

/** Advance of the letters of `--type-fan`, a little on the wide side. */
const NARROW = 4.6
const LETTER = 8
const WIDE = 12.5
const TEXT_MARGIN = 2
/** From the middle of a line of text to its baseline. */
const BASELINE = 4.7

/** A place of the fan: an Ahnentafel number, 2 for the father of the centre and 3 for the mother. */
export interface FanArc {
  inner: number
  outer: number
  /** Radians, clockwise from twelve o'clock. */
  start: number
  end: number
}

/** The father's side is the upper half, and in every sector the father comes first. */
export function arcAt(position: number): FanArc {
  const generation = 31 - Math.clz32(position)
  const step = (2 * Math.PI) / 2 ** generation
  const start = -Math.PI / 2 + (position - 2 ** generation) * step
  return {
    inner: RADII[generation - 1],
    outer: RADII[generation],
    start,
    end: start + step,
  }
}

export function sectorPath({ inner, outer, start, end }: FanArc): string {
  return `${curve(outer, start, end)}L${point(inner, end)}${arcTo(inner, end, start)}Z`
}

/**
 * The outline of a gap, without the lines it shares: two dashed lines on top
 * of each other look solid. `closes` draws the last side, for a gap whose
 * next neighbour is known.
 */
export function gapPath({ inner, outer, start, end }: FanArc, closes: boolean): string {
  const outline = `M${point(inner, start)}L${point(outer, start)}${arcTo(outer, start, end)}`
  return closes ? `${outline}L${point(inner, end)}` : outline
}

/** The line along the inner edge of a sector, `width` wide and inside it. */
export function crestPath({ inner, start, end }: FanArc, width: number): string {
  return curve(inner + width / 2, start, end)
}

/** The line a text stands on. In the lower half it runs backwards, so nothing is upside down. */
export function baselinePath({ inner, outer, start, end }: FanArc): string {
  const middle = (inner + outer) / 2
  return Math.cos((start + end) / 2) < -1e-9
    ? curve(middle + BASELINE, end, start)
    : curve(middle - BASELINE, start, end)
}

/** The first text that fits along the sector, or none: a cut text would say something else. */
export function fittingText(arc: FanArc, texts: readonly string[]): string | null {
  const length = ((arc.inner + arc.outer) / 2 - BASELINE) * (arc.end - arc.start) - TEXT_MARGIN
  return texts.find((text) => widthOf(text) <= length) ?? null
}

function widthOf(text: string): number {
  return [...text].reduce((width, letter) => {
    if (/[MWmw]/.test(letter)) return width + WIDE
    return width + (/[Iíìijlftr.,/ \u00a0]/.test(letter) ? NARROW : LETTER)
  }, 0)
}

/** The middle of a sector; the centre of the drawing for position 1. */
export function middleOf(position: number): { x: number; y: number } {
  if (position === 1) return { x: MIDDLE, y: MIDDLE }
  const { inner, outer, start, end } = arcAt(position)
  return at((inner + outer) / 2, (start + end) / 2)
}

function at(radius: number, angle: number): { x: number; y: number } {
  return { x: MIDDLE + radius * Math.sin(angle), y: MIDDLE - radius * Math.cos(angle) }
}

function point(radius: number, angle: number): string {
  const { x, y } = at(radius, angle)
  return `${round(x)} ${round(y)}`
}

function curve(radius: number, from: number, to: number): string {
  return `M${point(radius, from)}${arcTo(radius, from, to)}`
}

/** Never more than half a turn, so the large-arc flag is always 0. */
function arcTo(radius: number, from: number, to: number): string {
  return `A${radius} ${radius} 0 0 ${to > from ? 1 : 0} ${point(radius, to)}`
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}
