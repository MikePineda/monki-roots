import { Exception } from '@adonisjs/core/exceptions'
import type { TreeApiErrorCode } from '@monkiroots/shared'

const ERRORS = {
  E_TREE_NOT_FOUND: [404, 'There is no such tree'],
  E_REQUEST_NOT_FOUND: [404, 'There is no such request, or it was answered already'],
  E_INVALID_PASSPHRASE: [401, 'That is not the passphrase of this tree'],
  E_TOO_MANY_REQUESTS: [429, 'Too many attempts, try again later'],
  E_CROSS_SITE_REQUEST: [403, 'Requests from other sites are not allowed'],
  E_UNSUPPORTED_MEDIA_TYPE: [415, 'Send the body as application/json'],
  E_INVITATION_NOT_FOUND: [404, 'There is no such invitation'],
  E_DEVICE_KEY_REQUIRED: [400, 'Send the key of this device in the X-Device-Key header'],
  E_TOO_MANY_INVITATIONS: [429, 'Too many links were made here, try again later'],
  E_TREE_INVITATIONS_FULL: [409, 'This tree has too many links: withdraw one first'],
  E_GUEST_INVITATIONS_FULL: [409, 'The guests of this tree have too many links open'],
  E_TOO_MANY_GUEST_INVITATIONS: [429, 'The guests of this tree made too many links today'],
  E_TREE_VISITORS_FULL: [409, 'Too many visitors of this tree said who they are'],
  E_INVALID_VISITOR: [422, 'This answer cannot be kept'],
  E_TOO_MANY_VISITOR_CHANGES: [429, 'The answer was changed too often, try again later'],
  E_VISITOR_NOT_FOUND: [404, 'There is no such visitor'],
  E_INVALID_FEEDBACK: [422, 'This note cannot be kept'],
  E_TOO_MANY_FEEDBACK: [429, 'Too many notes were sent from here, try again later'],
  E_TREE_FEEDBACK_FULL: [409, 'Too many notes of this tree are waiting to be read'],
  E_FEEDBACK_NOT_FOUND: [404, 'There is no such note'],
  E_KEEPER_ONLY: [403, 'Only whoever keeps the tree may do this'],
} as const satisfies Partial<Record<TreeApiErrorCode, readonly [number, string]>>

/** An expected refusal: one fixed text per code, so no answer gives details away. */
export class TreeApiError extends Exception {
  constructor(code: keyof typeof ERRORS) {
    const [status, message] = ERRORS[code]
    super(message, { status, code })
  }
}
