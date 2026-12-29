/** From this age on a visitor is taken for one: whoever comes in by a link is grown up. */
export const ADULT_AGE = 18

/**
 * The youngest age at which somebody is taken for a parent. As low as the one the tree
 * dates its undated with (`EARLIEST_PARENTHOOD` of the shared rules): this rule takes an
 * offer away, so in doubt it keeps it.
 */
export const YOUNGEST_PARENT_AGE = 12

/** The recorded years of a life, as far as the tree shows them: `null` for what it does not. */
export interface RecordedLife {
  born: number | null
  died: number | null
}

/**
 * Whether somebody could have a child (`steps` 1) or a grandchild (2) who is an adult in
 * `thisYear`: a visitor is one, so nobody else is offered as their parent.
 *
 * - Without a recorded birth nothing can be said, and they can: a living relative with
 *   no child and nobody beside them in the tree may still be a parent.
 * - Born too late for it, they cannot: a child of the family is nobody's parent yet. Each
 *   step takes `YOUNGEST_PARENT_AGE`, and the visitor `ADULT_AGE`.
 * - Dead before they were `YOUNGEST_PARENT_AGE`, they cannot either.
 *
 * `thisYear` is passed in: nothing here looks at a clock.
 */
export function mayHaveAdultDescendant(
  { born, died }: RecordedLife,
  steps: 1 | 2,
  thisYear: number
): boolean {
  if (born === null) return true
  if (born + steps * YOUNGEST_PARENT_AGE + ADULT_AGE > thisYear) return false
  return died === null || died - born >= YOUNGEST_PARENT_AGE
}
