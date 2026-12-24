import { Exception } from '@adonisjs/core/exceptions'
import type { TreeApiErrorCode } from '@monkiroots/shared'

const ERRORS = {
  E_TREE_NOT_FOUND: [404, 'There is no such tree'],
  E_REQUEST_NOT_FOUND: [404, 'There is no such request, or it was answered already'],
  E_INVALID_PASSPHRASE: [401, 'That is not the passphrase of this tree'],
  E_TOO_MANY_REQUESTS: [429, 'Too many attempts, try again later'],
  E_CROSS_SITE_REQUEST: [403, 'Requests from other sites are not allowed'],
  E_UNSUPPORTED_MEDIA_TYPE: [415, 'Send the body as application/json'],
} as const satisfies Partial<Record<TreeApiErrorCode, readonly [number, string]>>

/** An expected refusal: one fixed text per code, so no answer gives details away. */
export class TreeApiError extends Exception {
  constructor(code: keyof typeof ERRORS) {
    const [status, message] = ERRORS[code]
    super(message, { status, code })
  }
}
