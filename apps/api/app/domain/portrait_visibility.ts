import type { LivingPolicy } from '@monkiroots/shared'

export interface PortraitConditions {
  /** What the owner decided for the tree. */
  tree: LivingPolicy
  /** What the served snapshot was made with; a rollback may serve a stricter one. */
  snapshot: LivingPolicy
  /** The owner's setting of the tree for the portraits of the living, off by default. */
  livingPortraitsShown: boolean
}

/**
 * Whether the portrait of a person may leave the server. `living` is what the
 * served snapshot says about them, `undefined` when they are not in it.
 */
export function mayShowPortrait(
  living: boolean | undefined,
  { tree, snapshot, livingPortraitsShown }: PortraitConditions
): boolean {
  if (living === undefined) return false
  if (!living) return true
  if (tree === 'full' && snapshot === 'full') return true
  // Under `hidden` nobody living is told about, so there is no face to show either.
  return livingPortraitsShown && tree !== 'hidden' && snapshot !== 'hidden'
}
