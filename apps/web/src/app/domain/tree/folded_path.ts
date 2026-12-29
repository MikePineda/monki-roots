/** What stays in sight when a path is folded. */
export interface PathFold {
  first: number
  last: number
  /** Hiding fewer than these would save nothing. */
  fewestFolded: number
}

/** The viewer, a parent and a grandparent, and the person at the end with the child before them. */
const SHORT: PathFold = { first: 3, last: 2, fewestFolded: 2 }

export interface FoldedPath<T> {
  first: readonly T[]
  /** Empty when the path is short enough to be seen whole. */
  folded: readonly T[]
  last: readonly T[]
}

/** A long path without its middle. */
export function foldPath<T>(
  steps: readonly T[],
  { first, last, fewestFolded }: PathFold = SHORT
): FoldedPath<T> {
  if (steps.length < first + fewestFolded + last) return { first: steps, folded: [], last: [] }
  return {
    first: steps.slice(0, first),
    folded: steps.slice(first, -last),
    last: steps.slice(-last),
  }
}
