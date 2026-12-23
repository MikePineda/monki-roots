/** The four grandparent branches; each slot has one colour and one shape. */
export const BRANCH_SLOTS = [1, 2, 3, 4] as const

export type BranchSlot = (typeof BRANCH_SLOTS)[number]

/** A branch is never told by colour alone: its name always travels with it. */
export interface BranchRef {
  slot: BranchSlot
  name: string
}
