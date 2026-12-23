import { LEAST_FRAME, onScreen, type MapBox, type MapPoint, type MapWindow } from './map-window'

/** The shapes an `rt-world-map` draws, already projected. All paths are SVG. */
export interface MapWorld {
  width: number
  height: number
  outline: string
  graticule: string
  /** Land that belongs to no country of the list. */
  land: string
  countries: readonly MapCountry[]
}

export interface MapCountry {
  code: string
  point: readonly [x: number, y: number]
  /** Around its main land; missing, with `path`, for a country without a shape. */
  box?: MapBox
  path?: string
}

/** A finger needs a country this wide, or a mark on it. */
export const LEAST_TARGET = 24
/** Pixels between two marks that can be told apart. */
const APART = 13
/** A shape this wide can be seen, although not pressed. */
const VISIBLE = 5

export function boxOf({ box, point }: MapCountry): MapBox {
  return box ?? [point[0], point[1], point[0], point[1]]
}

/**
 * What a frame has to hold, for countries with the most important first. That one is
 * seen whole. Of a later one that is larger than the closest frame (Russia is a third
 * of the map) only the place of its name counts, or it would push the others together.
 */
export function frameBoxes(countries: readonly MapCountry[]): MapBox[] {
  return countries.map((country, at) => {
    const { box, point } = country
    return at > 0 && box && widthAt(country, 1) > LEAST_FRAME
      ? [...point, ...point]
      : boxOf(country)
  })
}

/** Pixels of its longer side. */
export function widthAt(country: MapCountry, scale: number): number {
  const [left, top, right, bottom] = boxOf(country)
  return Math.max(right - left, bottom - top) * scale
}

/**
 * The countries that need a mark at a scale, the first of the list on top when two
 * meet. One gives way to a mark next to it only while its own shape can be seen: a
 * country without a visible shape always keeps its mark.
 */
export function marked(countries: readonly MapCountry[], scale: number): MapCountry[] {
  const marks: MapCountry[] = []
  for (const country of countries) {
    const width = widthAt(country, scale)
    if (width >= LEAST_TARGET) continue
    const isCrowded = marks.some(
      ({ point }) =>
        Math.hypot(point[0] - country.point[0], point[1] - country.point[1]) * scale < APART
    )
    if (width >= VISIBLE && isCrowded) continue
    marks.push(country)
  }
  return marks
}

/**
 * What a tap means: the mark under it, else the country under it, else the nearest
 * mark that a finger would have meant. `under` is the code of the shape that was hit.
 */
export function tapped(
  tap: MapPoint,
  under: string | null,
  marks: readonly MapCountry[],
  window: MapWindow
): string | null {
  let nearest: { code: string; distance: number } | null = null
  for (const { code, point } of marks) {
    const { x, y } = onScreen(window, point)
    const distance = Math.hypot(x - tap.x, y - tap.y)
    if (distance < (nearest?.distance ?? LEAST_TARGET)) nearest = { code, distance }
  }
  if (nearest && (under === null || nearest.distance < LEAST_TARGET / 2)) return nearest.code
  return under
}

/** A curve from one point to another, bent to its left: there and back are two lines. */
export function movePath(from: readonly number[], to: readonly number[]): string {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
  const bend = 0.22
  const middle = [(from[0] + to[0]) / 2 + dy * bend, (from[1] + to[1]) / 2 - dx * bend]
  return `M${from[0]} ${from[1]}Q${middle.map(Math.round).join(' ')} ${to[0]} ${to[1]}`
}
