import type { JourneyFilter } from './journey_filter.ts'

/** 1,024 ancestors can still be imagined; the next numbers only grow. */
const LAST_COUNTED_GENERATION = 10

/**
 * How many different ancestors a step can have at most; `null` when that tells nothing.
 *
 * Through one grandparent there is no such number: everybody stays in the generation of their
 * shortest path, which can go through another grandparent, so a step can have more of them
 * than that grandparent has places there.
 */
export function possibleAncestors(
  generation: number,
  { branch, follow }: JourneyFilter
): number | null {
  if (branch !== null || generation > LAST_COUNTED_GENERATION) return null
  return follow !== null && generation >= follow.from ? null : 2 ** generation
}
