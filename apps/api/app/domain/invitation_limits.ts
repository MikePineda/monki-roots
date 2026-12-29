/**
 * Links are counted in two pools, in the database, so that neither a restart nor a new
 * session forgets one. Whoever came in through a link is a guest, and whoever typed the
 * passphrase keeps the tree: nothing a guest does ever fills the pool of the keeper.
 */

/** How many links made with the passphrase may be neither withdrawn nor expired at a time. */
export const MAX_OPEN_KEEPER_INVITATIONS_PER_TREE = 100

/** The same for the links that guests made, all of them together. */
export const MAX_OPEN_GUEST_INVITATIONS_PER_TREE = 100

/**
 * How many links all the guests of a tree make in 24 hours, withdrawn ones included.
 * A link gives fifty sessions and each of them an allowance of its own, so only a count
 * for the tree bounds what one link can grow into.
 */
export const MAX_GUEST_INVITATIONS_PER_DAY = 30

export const GUEST_INVITATIONS_WINDOW_MS = 24 * 60 * 60 * 1000
