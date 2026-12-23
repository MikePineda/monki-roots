import { TreeOperationError } from '#domain/tree_operation_error'

/** A real tree has a handful of links that make somebody their own ancestor. */
export const MAX_CYCLE_CUTS = 20_000

/**
 * A cut can promote another preferred parent, who may close a cycle that only the
 * next round finds. More rounds need somebody with more preferred parents than that.
 */
export const MAX_CUT_ROUNDS = 10

export function tooManyCycles(): TreeOperationError {
  return new TreeOperationError(
    'E_TOO_MANY_CYCLES',
    'The tree has more than 20,000 links that close a cycle, or a person with more than 10 parents that do'
  )
}
