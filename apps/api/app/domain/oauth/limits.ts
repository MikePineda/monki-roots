/** Milliseconds. */
const SECOND = 1000
const MINUTE = 60 * SECOND
export const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** How long each thing the authorization server hands out lives. */
export const OAUTH_LIFETIMES = {
  /** A question waiting on the consent page. */
  request: 15 * MINUTE,
  code: 5 * MINUTE,
  access: HOUR,
  /** Rotated with every use. */
  refresh: 60 * DAY,
  /** However much it is used, the person is asked again after this. */
  grant: 365 * DAY,
} as const

/**
 * A refresh token that comes again this soon after its first use, while what it gave has
 * not refreshed yet, is a retry (a lost answer, two refreshes at once) and not a theft.
 */
export const REFRESH_RETRY_MS = 10 * SECOND

/**
 * Refreshes of one grant in an hour; one more ends it. An access token lasts an hour,
 * so a client needs one or two.
 */
export const MAX_REFRESHES_PER_HOUR = 60

/**
 * Refreshes in the life of a grant; one more ends it. Each leaves a row that is never
 * deleted before the grant, and a year of one an hour makes 8,760.
 */
export const MAX_REFRESHES_PER_GRANT = 20_000

/** Active grants of a tree; one more revokes the least recently used. */
export const MAX_GRANTS_PER_TREE = 10

/** A client nobody approved is forgotten after this long. */
export const UNGRANTED_CLIENT_MS = DAY

/** Clients nobody approved yet; one more deletes the oldest, so a flood shuts nobody out. */
export const MAX_UNGRANTED_CLIENTS = 5000

/** Questions of one client that may wait; one more deletes the oldest. */
export const MAX_PENDING_REQUESTS_PER_CLIENT = 20

/** Unanswered questions that one browser holds, each in a cookie; one more takes the oldest away. */
export const MAX_QUESTIONS_PER_BROWSER = 10

export const MAX_REDIRECT_URIS = 10

/** Of all of them together, as JSON. */
export const MAX_REDIRECT_URIS_BYTES = 4096

/** For `tree:connections`, which shows what was revoked lately too. */
export const REVOKED_GRANT_MS = 30 * DAY

/** The only one: there is nothing to write. */
export const SCOPE = 'read'
