import { refusalOf } from './refusal'

describe('why the server did not do what was asked', () => {
  it.each([
    ['E_TREE_NOT_FOUND', 404, 'locked'],
    ['E_INVITATION_NOT_FOUND', 404, 'closedLink'],
    ['E_TREE_INVITATIONS_FULL', 409, 'full'],
    ['E_GUEST_INVITATIONS_FULL', 409, 'full'],
    ['E_TREE_VISITORS_FULL', 409, 'full'],
    ['E_TREE_FEEDBACK_FULL', 409, 'full'],
    ['E_KEEPER_ONLY', 403, 'keeperOnly'],
    ['E_INVALID_VISITOR', 422, 'invalid'],
    ['E_INVALID_FEEDBACK', 422, 'invalid'],
    ['E_VALIDATION_ERROR', 422, 'invalid'],
    ['E_VISITOR_NOT_FOUND', 404, 'gone'],
    ['E_FEEDBACK_NOT_FOUND', 404, 'gone'],
    ['E_DEVICE_KEY_REQUIRED', 400, 'failed'],
    ['E_CROSS_SITE_REQUEST', 403, 'failed'],
    ['E_UNSUPPORTED_MEDIA_TYPE', 415, 'failed'],
    ['E_INVALID_JSON', 400, 'failed'],
  ])('test_%s_is_one_named_outcome', (code, status, kind) => {
    expect(refusalOf(status, code, null)).toEqual({ kind })
  })

  it.each([
    'E_TOO_MANY_REQUESTS',
    'E_TOO_MANY_INVITATIONS',
    'E_TOO_MANY_GUEST_INVITATIONS',
    'E_TOO_MANY_VISITOR_CHANGES',
    'E_TOO_MANY_FEEDBACK',
  ])('test_%s_says_how_long_to_wait', (code) => {
    expect(refusalOf(429, code, '48')).toEqual({ kind: 'tooMany', retryAfterSeconds: 48 })
    expect(refusalOf(429, code, '12.2')).toEqual({ kind: 'tooMany', retryAfterSeconds: 13 })
  })

  it.each([null, '', 'soon', '0', '-5'])(
    'test_a_wait_that_nobody_measured_is_a_minute: %j',
    (retryAfter) => {
      expect(refusalOf(429, 'E_TOO_MANY_FEEDBACK', retryAfter)).toEqual({
        kind: 'tooMany',
        retryAfterSeconds: 60,
      })
    }
  )

  it('test_no_answer_and_the_answer_of_the_service_worker_are_offline', () => {
    expect(refusalOf(0, null, null)).toEqual({ kind: 'offline' })
    expect(refusalOf(504, undefined, null)).toEqual({ kind: 'offline' })
  })

  it('test_a_limit_without_a_code_still_asks_to_wait', () => {
    expect(refusalOf(429, undefined, '7')).toEqual({ kind: 'tooMany', retryAfterSeconds: 7 })
  })

  it.each([
    [500, undefined],
    [404, 'E_SOMETHING_NEW'],
    [404, 'constructor'],
    [403, { code: 'E_KEEPER_ONLY' }],
    [200, 7],
  ])('test_anything_else_has_failed: %i %j', (status, code) => {
    expect(refusalOf(status, code, null)).toEqual({ kind: 'failed' })
  })
})
