import { test } from '@japa/runner'

/**
 * bin/test.ts loads scripts/test/no-network.mjs before anything else, so no
 * spec can reach the internet. These tests fail if that import goes away.
 */
test.group('No-network guard', () => {
  test('test_api_specs_cannot_reach_the_internet', async ({ assert }) => {
    const error: unknown = await fetch('https://example.com').then(
      () => null,
      (reason: unknown) => reason
    )

    assert.instanceOf(error, TypeError)
    const cause = (error as TypeError).cause
    assert.instanceOf(cause, Error)
    assert.equal((cause as Error).message, 'no-network: blocked example.com')
  })

  test('test_network_guard_is_installed_in_the_api_test_process', ({ assert }) => {
    const installed = (globalThis as Record<symbol, unknown>)[
      Symbol.for('monkiroots.no-network.installed')
    ]
    assert.isTrue(installed)
  })
})
