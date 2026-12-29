import type { TreeApiErrorCode } from '@monkiroots/shared'

/**
 * Why the server did not do what was asked, as a screen can say it. One name for each
 * thing somebody can do about it, whatever the route:
 *
 * - `offline`: no answer came. Try again with a connection.
 * - `locked`: the tree is not open in this browser (any more).
 * - `closedLink`: the link opens nothing, whatever the reason. The server tells no more.
 * - `tooMany`: wait `retryAfterSeconds`.
 * - `full`: the tree holds as many open links, waiting notes or visitors as it may, until
 *   some are withdrawn, handled or erased.
 * - `keeperOnly`: only for whoever came in with the passphrase.
 * - `invalid`: what was sent cannot be kept as it is.
 * - `gone`: the row is not there any more.
 * - `failed`: anything else, a mistake of the app included.
 */
export type Refusal =
  { kind: 'tooMany'; retryAfterSeconds: number } | { kind: Exclude<RefusalKind, 'tooMany'> }

export type RefusalKind =
  | 'offline'
  | 'locked'
  | 'closedLink'
  | 'tooMany'
  | 'full'
  | 'keeperOnly'
  | 'invalid'
  | 'gone'
  | 'failed'

/** Written as a record so that a new code of the server does not compile without its outcome. */
const BY_CODE: Record<TreeApiErrorCode, RefusalKind> = {
  E_TREE_NOT_FOUND: 'locked',
  E_INVITATION_NOT_FOUND: 'closedLink',
  E_TOO_MANY_REQUESTS: 'tooMany',
  E_TOO_MANY_INVITATIONS: 'tooMany',
  E_TOO_MANY_VISITOR_CHANGES: 'tooMany',
  E_TOO_MANY_FEEDBACK: 'tooMany',
  // Of everybody who came in with a link together: a day's allowance, with its wait.
  E_TOO_MANY_GUEST_INVITATIONS: 'tooMany',
  E_TREE_INVITATIONS_FULL: 'full',
  E_GUEST_INVITATIONS_FULL: 'full',
  E_TREE_VISITORS_FULL: 'full',
  E_TREE_FEEDBACK_FULL: 'full',
  E_KEEPER_ONLY: 'keeperOnly',
  E_INVALID_VISITOR: 'invalid',
  E_INVALID_FEEDBACK: 'invalid',
  E_VALIDATION_ERROR: 'invalid',
  E_VISITOR_NOT_FOUND: 'gone',
  E_FEEDBACK_NOT_FOUND: 'gone',
  // Of other routes, or what only a mistake of the app brings.
  E_REQUEST_NOT_FOUND: 'failed',
  E_INVALID_PASSPHRASE: 'failed',
  E_CROSS_SITE_REQUEST: 'failed',
  E_UNSUPPORTED_MEDIA_TYPE: 'failed',
  E_INVALID_JSON: 'failed',
  E_DEVICE_KEY_REQUIRED: 'failed',
}

/** Angular's service worker answers this instead of failing when there is no network. */
const GATEWAY_TIMEOUT = 504
/** The longest limit of the server is an hour: an answer that does not say waits a minute. */
const DEFAULT_WAIT_SECONDS = 60

/**
 * The outcome of an answer that is not a success. `status` is 0 when no answer came;
 * `code` is the `code` of the body, whatever it is; `retryAfter` the header of that name.
 * Nothing of the body but its code is read, and no text of it is ever shown.
 */
export function refusalOf(status: number, code: unknown, retryAfter: string | null): Refusal {
  if (status === 0 || status === GATEWAY_TIMEOUT) return { kind: 'offline' }
  const known = typeof code === 'string' && Object.hasOwn(BY_CODE, code)
  const kind = known ? BY_CODE[code as TreeApiErrorCode] : status === 429 ? 'tooMany' : 'failed'
  if (kind !== 'tooMany') return { kind }
  const seconds = Math.ceil(Number(retryAfter ?? ''))
  const retryAfterSeconds = Number.isFinite(seconds) && seconds > 0 ? seconds : DEFAULT_WAIT_SECONDS
  return { kind, retryAfterSeconds }
}
