import type { BranchSlot } from '../branch/branch'

/** The drawing is this wide and high; the page scales it. */
export const RIVER_WIDTH = 358
export const RIVER_HEIGHT = 168
export const RIVER_MOUTH = { x: 179, y: 142 }

/** Stroke width of each level, from the mouth up. */
const WIDTHS = [5, 3.4, 2.2, 1.6, 1.2, 1, 0.8, 0.7, 0.6]
/** Levels above a grandparent: at least, and at most. */
const FEWEST_FORKS = 1
const MOST_FORKS = 6
/** Where the two parents join, and where each grandparent flows into them. */
const PARENTS_Y = 114
const GRANDPARENTS_Y = 74
const FORK_HEIGHT = 9.5

export interface Tributary {
  slot: BranchSlot
  /** Share of the longest line, 0 to 1. */
  reach: number
}

export interface RiverStroke {
  /** `null` for the part every branch shares. */
  slot: BranchSlot | null
  width: number
  path: string
}

interface Point {
  x: number
  y: number
}

/**
 * The strokes of a basin: the viewer at the mouth, one tributary per known
 * grandparent, forking higher the farther the tree goes through them. The
 * forks are decoration, not persons. The same input always gives the same drawing.
 */
export function riverCourse(tributaries: readonly Tributary[]): RiverStroke[] {
  const trunk: string[] = []
  const strokes: RiverStroke[] = []
  for (const slots of [
    [1, 2],
    [3, 4],
  ]) {
    const known = tributaries.filter(({ slot }) => slots.includes(slot))
    if (known.length === 0) continue
    const parent = { x: slots[0] === 1 ? 96.7 : 261.3, y: PARENTS_Y }
    trunk.push(curve(RIVER_MOUTH, parent, 5))
    for (const { slot, reach } of known) {
      const grandparent = { x: columnCentre(slot), y: GRANDPARENTS_Y }
      strokes.push({ slot, width: WIDTHS[1], path: curve(parent, grandparent, 0) })
      strokes.push(...forks(slot, grandparent, reach))
    }
  }
  return trunk.length === 0
    ? []
    : [{ slot: null, width: WIDTHS[0], path: trunk.join('') }, ...strokes]
}

const columnCentre = (slot: BranchSlot) => ((slot - 0.5) * RIVER_WIDTH) / 4

function forks(slot: BranchSlot, start: Point, reach: number): RiverStroke[] {
  const share = Math.sqrt(Math.min(1, Math.max(0, reach)))
  const levels = Math.round(FEWEST_FORKS + share * (MOST_FORKS - FEWEST_FORKS))
  const random = noise(slot * 7919)
  const strokes: RiverStroke[] = []
  let ends = [start]
  let spread = RIVER_WIDTH / 4 / 4.6
  for (let level = 1; level <= levels; level++, spread /= 2) {
    const next: Point[] = []
    let path = ''
    for (const from of ends) {
      const sides = level > 4 && random() < 0.35 ? [random() < 0.5 ? -1 : 1] : [-1, 1]
      for (const side of sides) {
        const to = {
          x: from.x + side * Math.max(1.2, spread) * (0.85 + random() * 0.3),
          y: from.y - FORK_HEIGHT * (0.85 + random() * 0.3),
        }
        path += curve(from, to, (random() - 0.5) * 9)
        next.push(to)
      }
    }
    strokes.push({ slot, width: WIDTHS[level + 1], path })
    ends = next
  }
  return strokes
}

/** Leaves one point upwards and reaches the other from below; `bend` makes it wander. */
function curve(from: Point, to: Point, bend: number): string {
  const middle = (from.y + to.y) / 2
  const points = [from.x, from.y, from.x + bend, middle, to.x - bend, middle, to.x, to.y]
  const [x, y, ...rest] = points.map((value) => Math.round(value * 10) / 10)
  return `M${x} ${y}C${rest.join(' ')}`
}

/** A small seeded generator: the drawing must not change between two visits. */
function noise(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 16_807) % 2_147_483_647
    return state / 2_147_483_647
  }
}
