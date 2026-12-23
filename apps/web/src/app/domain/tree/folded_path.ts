/** Persons always shown: the viewer, a parent and a grandparent. */
const FIRST = 3
/** …and the person at the end with the child before them. */
const LAST = 2
/** Hiding a single person would save nothing. */
const FEWEST_FOLDED = 2

export interface FoldedPath<T> {
  first: readonly T[]
  /** Empty when the path is short enough to be seen whole. */
  folded: readonly T[]
  last: readonly T[]
}

/** A long path without its middle. */
export function foldPath<T>(steps: readonly T[]): FoldedPath<T> {
  if (steps.length < FIRST + FEWEST_FOLDED + LAST) return { first: steps, folded: [], last: [] }
  return {
    first: steps.slice(0, FIRST),
    folded: steps.slice(FIRST, -LAST),
    last: steps.slice(-LAST),
  }
}
