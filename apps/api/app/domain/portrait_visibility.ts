import type { LivingPolicy } from '@monkiroots/shared'

export interface PortraitPolicies {
  /** What the owner decided for the tree. */
  tree: LivingPolicy
  /** What the served snapshot was made with; a rollback may serve a stricter one. */
  snapshot: LivingPolicy
}

/**
 * Whether the portrait of a person may leave the server. `living` is what the
 * served snapshot says about them, `undefined` when they are not in it.
 */
export function mayShowPortrait(living: boolean | undefined, policies: PortraitPolicies): boolean {
  if (living === undefined) return false
  return !living || (policies.tree === 'full' && policies.snapshot === 'full')
}
