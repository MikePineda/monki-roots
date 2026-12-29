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
 * - `rejected`: the server will never take this request as it is: a mistake of the app,
 *   or a body it does not read. Sending the same again changes nothing.
 * - `failed`: the server failed, or nothing else fits. Later it may work.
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
  | 'rejected'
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
  E_REQUEST_NOT_FOUND: 'rejected',
  E_INVALID_PASSPHRASE: 'rejected',
  E_CROSS_SITE_REQUEST: 'rejected',
  E_UNSUPPORTED_MEDIA_TYPE: 'rejected',
  E_INVALID_JSON: 'rejected',
  E_DEVICE_KEY_REQUIRED: 'rejected',
}

/** Angular's service worker answers this instead of failing when there is no network. */
const GATEWAY_TIMEOUT = 504
const TOO_MANY = 429
/** The one refusal of its hundred that asks to try again: the server gave up waiting for the request. */
const REQUEST_TIMEOUT = 408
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
  const kind = known ? BY_CODE[code as TreeApiErrorCode] : unnamed(status)
  if (kind !== 'tooMany') return { kind }
  const seconds = Math.ceil(Number(retryAfter ?? ''))
  const retryAfterSeconds = Number.isFinite(seconds) && seconds > 0 ? seconds : DEFAULT_WAIT_SECONDS
  return { kind, retryAfterSeconds }
}

/**
 * Of an answer without a code that is known here: a status of the four hundreds says
 * that the request is wrong as it is (too long, not JSON, not allowed), so it is
 * `rejected`; anything else is the server's failure.
 */
function unnamed(status: number): RefusalKind {
  if (status === TOO_MANY) return 'tooMany'
  const isRefused = status >= 400 && status < 500 && status !== REQUEST_TIMEOUT
  return isRefused ? 'rejected' : 'failed'
}
