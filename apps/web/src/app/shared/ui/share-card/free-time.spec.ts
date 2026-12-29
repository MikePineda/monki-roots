import { afterFreeTime } from './free-time'

/** Keeps the thread, as a slow phone that starts the app or draws a card does. */
function keepBusy(milliseconds: number): void {
  const until = performance.now() + milliseconds
  while (performance.now() < until);
}

describe('afterFreeTime', () => {
  afterEach(() => vi.useRealTimers())

  it('test_a_free_device_waits_the_time_that_was_said_and_no_more', () => {
    vi.useFakeTimers()
    const done = vi.fn()
    afterFreeTime(3000, done)

    vi.advanceTimersByTime(2999)
    expect(done).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(done).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(10_000)
    expect(done).toHaveBeenCalledOnce()
  })

  it('test_a_stretch_in_which_the_device_was_busy_does_not_use_the_time_up', async () => {
    const order: string[] = []
    const isOver = new Promise<void>((resolve) =>
      afterFreeTime(300, () => {
        order.push('over')
        resolve()
      })
    )

    keepBusy(400)
    // What was waiting for the device has its turn before the time is over.
    setTimeout(() => order.push('answer'))
    await isOver

    expect(order).toEqual(['answer', 'over'])
  })

  it('test_a_wait_that_is_called_off_never_ends', () => {
    vi.useFakeTimers()
    const done = vi.fn()

    afterFreeTime(300, done)()
    vi.advanceTimersByTime(1000)

    expect(done).not.toHaveBeenCalled()
  })
})
