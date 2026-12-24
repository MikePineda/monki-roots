import { test } from '@japa/runner'
import { RateLimiter } from '#domain/rate_limiter'

test.group('Calls per minute', () => {
  test('test_one_call_too_many_says_how_long_to_wait', ({ assert }) => {
    const clock = { now: 0 }
    const limiter = new RateLimiter(() => clock.now)

    assert.isNull(limiter.take('zelpha', 2))
    clock.now = 20_000
    assert.isNull(limiter.take('zelpha', 2))
    assert.equal(limiter.take('zelpha', 2), 40)
    assert.isNull(limiter.take('quimbo', 2))

    clock.now = RateLimiter.WINDOW_MS
    assert.isNull(limiter.take('zelpha', 2))
  })
})
