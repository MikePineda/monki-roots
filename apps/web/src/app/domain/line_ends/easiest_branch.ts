import type { LineEndBranch } from './line_end_lists'

/**
 * The grandparent to research first: the one whose nearest end is nearest and,
 * among equals, with the fewest ends. `null` when there is nothing to compare.
 */
export function easiestBranch(
  branches: readonly LineEndBranch[]
): (LineEndBranch & { nearestGeneration: number }) | null {
  const open = branches.flatMap((branch) =>
    branch.nearestGeneration === null
      ? []
      : [{ ...branch, nearestGeneration: branch.nearestGeneration }]
  )
  if (open.length < 2) return null
  return open.reduce((best, one) =>
    one.nearestGeneration < best.nearestGeneration ||
    (one.nearestGeneration === best.nearestGeneration && one.ends < best.ends)
      ? one
      : best
  )
}
