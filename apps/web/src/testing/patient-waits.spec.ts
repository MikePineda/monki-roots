import { TEST_LIMIT_MS, WAIT_LIMIT_MS } from './time-limits'

describe('the waits of the suite', () => {
  it('test_a_wait_outlasts_a_second_of_a_busy_machine', async () => {
    const start = performance.now()

    await vi.waitFor(() => expect(performance.now() - start).toBeGreaterThan(1200))
    await vi.waitUntil(() => performance.now() - start > 2400)
  })

  it('test_a_wait_can_name_a_limit_of_its_own', async () => {
    const never = () => expect('here').toBe('there')

    await expect(vi.waitFor(never, 60)).rejects.toThrow('there')
    await expect(vi.waitFor(never, { timeout: 60 })).rejects.toThrow('there')
  })

  it('test_a_wait_ends_before_its_test_does', ({ task }) => {
    expect(task.timeout).toBe(TEST_LIMIT_MS)
    expect(WAIT_LIMIT_MS).toBeLessThan(TEST_LIMIT_MS)
  })
})
