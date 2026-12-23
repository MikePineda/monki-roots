import { skyRadii } from './sky_scale'
import type { SpanningTree } from './spanning_tree'

/** Left free at the top, in radians: the scale is written there, between the two sides. */
export const SEAM = 0.14

/**
 * What a branch weighs is its number of stars to this power. With 1, a line alone next to
 * a branch of thousands has no room at all; with 0, a branch of thousands has as much as it.
 */
const FAIRNESS = 0.6

/** Where each star is, in a circle of radius 1 around the pole, `y` downwards. */
export interface SkyLayout {
  x: Float32Array
  y: Float32Array
  /** Radians from the top, to the left: the middle of the room of its branch. */
  angle: Float64Array
  /** Radians its branch has for itself. */
  room: Float64Array
}

/**
 * Each star shares its room out among those that hang from it, by what hangs from them in
 * turn, and stands in the middle of its own. The father's side goes first.
 */
export function skyLayout({ hangsFrom, generations }: SpanningTree): SkyLayout {
  const count = hangsFrom.length
  const above = new Float64Array(count).fill(1)
  // Whoever hangs from a star comes after it.
  for (let star = count - 1; star > 0; star--) above[hangsFrom[star]] += above[star]
  const weight = above.map((stars) => stars ** FAIRNESS)
  const weightAbove = new Float64Array(count)
  for (let star = 1; star < count; star++) weightAbove[hangsFrom[star]] += weight[star]

  const angle = new Float64Array(count)
  const room = new Float64Array(count)
  /** Where the room that is still free of each star starts. */
  const free = new Float64Array(count)
  room[0] = 2 * Math.PI - SEAM
  free[0] = SEAM / 2
  angle[0] = Math.PI
  const x = new Float32Array(count)
  const y = new Float32Array(count)
  const radii = skyRadii(generations[count - 1])
  for (let star = 1; star < count; star++) {
    const child = hangsFrom[star]
    room[star] = (room[child] * weight[star]) / weightAbove[child]
    free[star] = free[child]
    angle[star] = free[child] + room[star] / 2
    free[child] += room[star]
    const radius = radii[generations[star]]
    x[star] = -Math.sin(angle[star]) * radius
    y[star] = -Math.cos(angle[star]) * radius
  }
  return { x, y, angle, room }
}
