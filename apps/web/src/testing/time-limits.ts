/**
 * How long the suite waits before it gives up. Neither limit says anything about the speed
 * of the code: they only end a test that would never end, and are long enough for a busy
 * laptop or a small runner. What has to be fast has a budget of processor time that its
 * test asserts, on the cheapest of a few rounds (`cpuMsInTurns`).
 */
export const TEST_LIMIT_MS = 60_000

/** Of one `vi.waitFor`. Shorter than a test, so a failure says what never came. */
export const WAIT_LIMIT_MS = 15_000
