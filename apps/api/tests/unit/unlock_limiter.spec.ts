import { test } from '@japa/runner'
import { UnlockLimiter } from '#domain/unlock_limiter'

const MINUTE = 60_000

function limiterAt() {
  const clock = { now: 0 }
  return { clock, limiter: new UnlockLimiter(() => clock.now) }
}

test.group('Unlock limiter', () => {
  test('test_a_client_has_five_attempts_per_minute', ({ assert }) => {
    const { clock, limiter } = limiterAt()
    for (let attempt = 0; attempt < 5; attempt++) {
      assert.isTrue(limiter.start('one', 1).allowed)
      clock.now += 1000
    }

    assert.deepEqual(limiter.start('one', 2), { allowed: false, retryAfterSeconds: 55 })
    assert.isTrue(limiter.start('two', 1).allowed)
    clock.now = MINUTE
    assert.isTrue(limiter.start('one', 1).allowed)
    assert.isFalse(limiter.start('one', 1).allowed)
  })

  test('test_a_tree_has_thirty_attempts_per_hour_from_everybody', ({ assert }) => {
    const { clock, limiter } = limiterAt()
    for (let client = 0; client < 30; client++) {
      assert.isTrue(limiter.start(`client ${client}`, 1).allowed)
    }

    assert.deepEqual(limiter.start('new', 1), { allowed: false, retryAfterSeconds: 3600 })
    assert.isTrue(limiter.start('new', 2).allowed)
    clock.now = 60 * MINUTE
    assert.isTrue(limiter.start('new', 1).allowed)
  })

  test('test_a_right_passphrase_gives_its_attempt_back_once', ({ assert }) => {
    const { limiter } = limiterAt()
    for (let attempt = 0; attempt < 4; attempt++) limiter.start('one', 1)
    const right = limiter.start('one', 1)
    assert.isFalse(limiter.start('one', 1).allowed)

    if (right.allowed) {
      right.succeeded()
      right.succeeded()
    }

    assert.isTrue(limiter.start('one', 1).allowed)
    assert.isFalse(limiter.start('one', 1).allowed)
  })

  test('test_unknown_trees_share_one_count', ({ assert }) => {
    const { limiter } = limiterAt()
    for (let client = 0; client < 30; client++) limiter.start(`client ${client}`, null)

    assert.isFalse(limiter.start('new', null).allowed)
    assert.isTrue(limiter.start('new', 1).allowed)
  })
})
