import type { GrandparentBranch, Kinship } from '@monkiroots/shared'
import { GRANDPARENT_SLOTS, GRANDPARENTS } from '../tree/grandparent_slot'

/** The grandparent of the viewer an ancestor is reached through, when there is only one. */
export function uniqueGrandparent(kinship: Kinship): GrandparentBranch | null {
  if (kinship.kind !== 'ancestor') return null
  // One bit for each grandparent, in the order of the slots.
  const bit = (branch: GrandparentBranch) => 1 << (GRANDPARENT_SLOTS[branch] - 1)
  return GRANDPARENTS.find((branch) => bit(branch) === kinship.grandparentBranches) ?? null
}
