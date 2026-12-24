describe('the frames of the window under a fake clock', () => {
  let button: HTMLButtonElement

  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
  /** jsdom looks after a focus that is lost in a frame of its own. */
  const loseTheFocus = () => {
    button.focus()
    button.remove()
  }

  beforeEach(async () => {
    button = document.createElement('button')
    document.body.append(button)
    // None is on its way.
    await frame()
  })
  afterEach(() => {
    vi.useRealTimers()
    button.remove()
  })

  it('test_a_window_still_has_frames_after_a_fake_clock', async () => {
    vi.useFakeTimers()
    loseTheFocus()
    vi.useRealTimers()

    const drawn = vi.fn()
    requestAnimationFrame(drawn)
    await vi.waitFor(() => expect(drawn).toHaveBeenCalledOnce())
  })

  it('test_a_window_still_has_frames_after_two_fake_clocks_in_a_row', async () => {
    vi.useFakeTimers()
    loseTheFocus()
    vi.useFakeTimers()
    document.body.append(button)
    loseTheFocus()
    vi.useRealTimers()

    const drawn = vi.fn()
    requestAnimationFrame(drawn)
    await vi.waitFor(() => expect(drawn).toHaveBeenCalledOnce())
  })

  it('test_what_a_test_asks_for_waits_for_its_fake_clock', () => {
    vi.useFakeTimers()
    const [later, drawn, never] = [vi.fn(), vi.fn(), vi.fn()]
    setTimeout(later, 17)
    requestAnimationFrame(drawn)
    clearTimeout(setTimeout(never, 17))
    expect(vi.getTimerCount()).toBe(2)

    vi.advanceTimersByTime(17)
    expect(later).toHaveBeenCalledOnce()
    expect(drawn).toHaveBeenCalledOnce()
    expect(never).not.toHaveBeenCalled()
  })
})
