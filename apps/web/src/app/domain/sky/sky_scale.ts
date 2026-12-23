/** The edge of the chart, whose centre is 0. */
export const RIM = 1

/** The deepest generation, a little inside: a star on the rim would be cut by it. */
const FARTHEST = 0.95
/** These take the same room each. */
const EVEN_GENERATIONS = 6
/** Fewer than these do not spread over the whole chart. */
const FEWEST_GENERATIONS = 3
/**
 * How fast the room of a generation shrinks after the sixth. With 1 a line of 120
 * generations leaves a quarter of the way to the first six, and with 2 the far
 * ones fall on one another; this leaves them two fifths.
 */
const SQUEEZE = 1.5

/** How far from the pole each generation is, from 0 for the viewer to the deepest one. */
export function skyRadii(deepest: number): Float64Array {
  const radii = new Float64Array(deepest + 1)
  for (let generation = 1; generation <= deepest; generation++) {
    const room = generation <= EVEN_GENERATIONS ? 1 : (EVEN_GENERATIONS / generation) ** SQUEEZE
    radii[generation] = radii[generation - 1] + room
  }
  const whole = Math.max(FEWEST_GENERATIONS, radii[deepest])
  return radii.map((radius) => (radius / whole) * FARTHEST)
}
