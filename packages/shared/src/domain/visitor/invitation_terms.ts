const DAY_MS = 24 * 60 * 60 * 1000

/**
 * The only place that says how long a link into a tree lives and how many devices it
 * lets in. Every link is the same: whoever opens one says who they are once inside.
 */
export const INVITATION_TERMS = {
  /** From the moment it is made, however much it is used. */
  lifetimeMs: 30 * DAY_MS,
  maxUses: 50,
} as const
