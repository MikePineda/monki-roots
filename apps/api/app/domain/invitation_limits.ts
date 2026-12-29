/**
 * Links are counted in the database, so that neither a restart nor a new session
 * forgets one, and in pools that never mix. Whoever typed the passphrase keeps the tree
 * and has a pool of their own: nothing a guest does ever fills it. Whoever came in
 * through a link is a guest of the line of that link: the link made with the passphrase
 * that theirs descends from, its root. Each line has its share, so that one guest spends
 * neither what the guests of another line may make nor the whole of the tree; the
 * numbers for the tree are the ceiling above the lines. The keeper sends one link to everybody,
 * so one line is often the whole family: its share is a family's, not a person's.
 */

/** How many links made with the passphrase may be neither withdrawn nor expired at a time. */
export const MAX_OPEN_KEEPER_INVITATIONS_PER_TREE = 100

/** The same for the links that the guests of one line made. */
export const MAX_OPEN_GUEST_INVITATIONS_PER_ROOT = 50

/** And for the links that all the guests of a tree made, whatever their line. */
export const MAX_OPEN_GUEST_INVITATIONS_PER_TREE = 100

/**
 * How many links the guests of one line make in 24 hours, withdrawn ones included: a
 * link gives fifty sessions and each of them an allowance of its own, so only a count
 * in the table bounds what one link can grow into.
 */
export const MAX_GUEST_INVITATIONS_PER_ROOT_PER_DAY = 20

/**
 * The same for all the guests of a tree. A line whose root was withdrawn is not in it:
 * what its guests made no longer counts against anybody else.
 */
export const MAX_GUEST_INVITATIONS_PER_DAY = 30

export const GUEST_INVITATIONS_WINDOW_MS = 24 * 60 * 60 * 1000
