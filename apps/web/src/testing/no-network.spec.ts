/**
 * vitest-base.config.ts registers scripts/test/no-network.mjs as a setup
 * file, so no spec can reach the internet. These tests fail if the Angular
 * unit-test builder drops that setup file.
 */
describe('no-network guard', () => {
  it('test_web_specs_cannot_reach_the_internet', async () => {
    const error: unknown = await fetch('https://example.com').then(
      () => null,
      (reason: unknown) => reason
    )

    expect(error).toBeInstanceOf(TypeError)
    const cause = (error as TypeError).cause
    expect(cause).toBeInstanceOf(Error)
    expect((cause as Error).message).toBe('no-network: blocked example.com')
  })

  it('test_network_guard_is_installed_in_the_web_test_process', () => {
    const installed = (globalThis as Record<symbol, unknown>)[
      Symbol.for('monkiroots.no-network.installed')
    ]
    expect(installed).toBe(true)
  })
})
