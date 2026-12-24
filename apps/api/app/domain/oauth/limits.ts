/** Milliseconds. */
const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** How long each thing the authorization server hands out lives. */
export const OAUTH_LIFETIMES = {
  /** A question waiting on the consent page. */
  request: 15 * MINUTE,
  code: 5 * MINUTE,
  access: HOUR,
  /** Rotated with every use. */
  refresh: 60 * DAY,
} as const

/**
 * A refresh token that comes again this soon after its first use is a retry (a
 * lost answer, two refreshes at once) and not a theft.
 */
export const REFRESH_RETRY_MS = MINUTE

/** Extra pairs that the retries of one refresh token may get. */
export const MAX_REFRESH_RETRIES = 3

/** Active grants of a tree; one more revokes the least recently used. */
export const MAX_GRANTS_PER_TREE = 10

/** A client nobody approved is forgotten after this long. */
export const UNGRANTED_CLIENT_MS = DAY

/** Clients nobody approved yet; one more deletes the oldest, so a flood shuts nobody out. */
export const MAX_UNGRANTED_CLIENTS = 5000

/** Questions of one client that may wait; one more deletes the oldest. */
export const MAX_PENDING_REQUESTS_PER_CLIENT = 20

export const MAX_REDIRECT_URIS = 10

/** Of all of them together, as JSON. */
export const MAX_REDIRECT_URIS_BYTES = 4096

/** For `tree:connections`, which shows what was revoked lately too. */
export const REVOKED_GRANT_MS = 30 * DAY

/** The only one: there is nothing to write. */
export const SCOPE = 'read'
