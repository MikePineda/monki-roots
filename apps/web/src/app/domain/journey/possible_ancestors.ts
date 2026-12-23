import type { JourneyFilter } from './journey_filter'

/** 1,024 ancestors can still be imagined; the next numbers only grow. */
const LAST_COUNTED_GENERATION = 10

/** How many ancestors a step can have at most; `null` when that tells nothing. */
export function possibleAncestors(
  generation: number,
  { branch, follow }: JourneyFilter
): number | null {
  if (generation > LAST_COUNTED_GENERATION) return null
  if (follow !== null && generation >= follow.from) return null
  if (branch === null) return 2 ** generation
  // The parent and the grandparent on the way are one each.
  return generation > 2 ? 2 ** (generation - 2) : null
}
