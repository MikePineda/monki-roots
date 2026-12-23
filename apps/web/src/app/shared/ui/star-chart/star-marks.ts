import { onScreen, rimRadius, type StarPoint, type StarStage, type StarWindow } from './star-window'

/**
 * Everything a chart draws, in arrays that run in parallel: an entry is a star, and
 * the first one is the pole. Positions are in a circle of radius 1, `y` downwards.
 */
export interface StarSky {
  x: ArrayLike<number>
  y: ArrayLike<number>
  /** The star its line goes to; -1 for the pole. */
  hangsFrom: ArrayLike<number>
  /** From 1, the brightest, to 5. */
  magnitudes: ArrayLike<number>
  /** 1 for a star that is only drawn in outline. */
  isHollow: ArrayLike<number>
  /** 1 for a star with the bar of a double one. */
  isDouble: ArrayLike<number>
  /** How far from the pole each ring is; the first one is the pole itself. */
  radii: ArrayLike<number>
  /** Radians from the top, to the left, where two constellations meet. */
  boundaries: readonly number[]
}

/** The name of a constellation, and where its middle goes. */
export interface StarName extends StarPoint {
  /** One or two lines, the name first. */
  lines: readonly string[]
  /** The names of larger ones are placed before. */
  stars: number
}

/** Pixels from the middle of a star to its edge in the whole sky, from the brightest. */
const SIZES = [4.6, 3.4, 2.4, 1.4, 0.6] as const
/** Stars grow much less than the sky, so that there is more and more between them. */
const GROWTH = 0.33
/** A finger, from its middle. */
const FINGER = 24

export function starRadius(magnitude: number, scale: number): number {
  return SIZES[magnitude - 1] * scale ** GROWTH
}

/**
 * The star under a finger: of those within its reach the closest one, counted from the edge
 * of the star, so that a bright one is easier to take. One pass over all of them takes a
 * fraction of a millisecond with tens of thousands.
 */
export function starAt(
  { x, y, magnitudes }: StarSky,
  at: StarPoint,
  window: StarWindow,
  stage: StarStage
): number | null {
  const radius = rimRadius(stage, window.scale)
  const edges = SIZES.map((_, index) => starRadius(index + 1, window.scale))
  let found: number | null = null
  let nearest = FINGER
  for (let star = 0; star < x.length; star++) {
    const across = window.x + x[star] * radius - at.x
    if (across > 2 * FINGER || across < -2 * FINGER) continue
    const down = window.y + y[star] * radius - at.y
    const distance = Math.hypot(across, down) - edges[magnitudes[star] - 1]
    if (distance < nearest) {
      nearest = distance
      found = star
    }
  }
  return found
}

/** Between the rings that are drawn: 1, 2, 3… and farther out 10, 15, 20, 30… */
const STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500]

/**
 * The rings that have at least `room` pixels between them, from the pole out. They go in
 * round numbers, in steps that only grow.
 */
export function ringsWithRoom(radii: ArrayLike<number>, pixels: number, room: number): number[] {
  const rings: number[] = []
  let last = 0
  for (let step = 0; step < STEPS.length;) {
    const next = (Math.floor(last / STEPS[step]) + 1) * STEPS[step]
    if (next >= radii.length) {
      // A longer step goes even farther.
      break
    }
    if ((radii[next] - radii[last]) * pixels < room) step++
    else rings.push((last = next))
  }
  return rings
}

/** Pixels on the stage. */
export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

/** A name that fits, and where its first line is written, centred. */
export interface PlacedName extends StarPoint {
  lines: readonly string[]
}

/**
 * The names that touch no other, the larger constellations first. One that is on the stage
 * moves as little as it takes to be whole.
 */
export function placedNames(
  names: readonly StarName[],
  window: StarWindow,
  stage: StarStage,
  sizeOf: (lines: readonly string[]) => { width: number; height: number },
  /** Where something else is written. */
  written: readonly Box[] = []
): PlacedName[] {
  const taken = [...written]
  const placed: PlacedName[] = []
  for (const name of [...names].sort((a, b) => b.stars - a.stars)) {
    const { width, height } = sizeOf(name.lines)
    const at = onScreen(window, name, stage)
    const isOut = at.x < 0 || at.y < 0 || at.x > stage.width || at.y > stage.height
    if (isOut || width > stage.width || height > stage.height) continue
    const x = Math.min(stage.width - width / 2, Math.max(width / 2, at.x))
    const top = Math.min(stage.height - height, Math.max(0, at.y - height / 2))
    const box = { left: x - width / 2, top, right: x + width / 2, bottom: top + height }
    if (taken.some((other) => touch(box, other))) continue
    taken.push(box)
    placed.push({ lines: name.lines, x, y: top })
  }
  return placed
}

function touch(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
}
