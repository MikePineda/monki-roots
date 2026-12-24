/**
 * A place above the focus of the family tree, in an address and in a question: its
 * Ahnentafel number in base 16. The focus is 1, the father of `n` is `2n` and the mother
 * `2n + 1`, so a place 270 generations up takes 68 digits.
 */
export type PlaceNumber = string

/** Places opened by hand. The oldest one gives way to one more. */
export const MOST_OPENINGS = 12

/** Longer than any line an import accepts: 1,000 generations. */
const PLACE_NUMBER = /^[1-9a-f][0-9a-f]{0,255}$/

export function isPlaceNumber(value: unknown): value is PlaceNumber {
  return typeof value === 'string' && PLACE_NUMBER.test(value)
}

/** The steps from the focus up: 0 to a father, 1 to a mother. */
export function stepsOf(place: PlaceNumber): string {
  return BigInt(`0x${place}`).toString(2).slice(1)
}

export function placeOfSteps(steps: string): PlaceNumber {
  return BigInt(`0b1${steps}`).toString(16)
}

/** A place farther up the same line takes the room of the one it goes on from. */
export function withOpening(open: readonly PlaceNumber[], place: PlaceNumber): PlaceNumber[] {
  const steps = stepsOf(place)
  return [...open.filter((one) => !steps.startsWith(stepsOf(one))), place].slice(-MOST_OPENINGS)
}

/** The place to open for one more step along a line, from somebody and their `climb`. */
export function placeAlong(place: PlaceNumber, climb: string): PlaceNumber {
  return placeOfSteps(stepsOf(place) + climb)
}
