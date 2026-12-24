import { vi } from 'vitest'

/**
 * jsdom draws its frames with one `setTimeout` at a time, the one of the global scope, and asks
 * for another only when that one has fired. It also asks on its own, when an element with the
 * focus changes or goes. Asked for under a fake clock and not reached before the clock was
 * taken away, that timer never fired: `requestAnimationFrame` was dead for the rest of the
 * window, which the spec files of one worker share.
 *
 * This setup file leaves the frames of the window on the real clock. What a test itself asks
 * for, `requestAnimationFrame` included, still waits for the fake one.
 */
const REAL_FRAMES = Symbol.for('monkiroots.real-frames')
/** How long jsdom waits for a frame: no whole number, so nobody else asks for it. */
const FRAME_MS = 1000 / 60
const clocks = vi as typeof vi & { [REAL_FRAMES]?: true }

// The spec files of one process share `vi`, and each of them runs this file.
if (!clocks[REAL_FRAMES]) {
  clocks[REAL_FRAMES] = true
  const { useFakeTimers } = vi
  let real = { setTimeout, clearTimeout }
  vi.useFakeTimers = (config) => {
    if (!vi.isFakeTimers()) real = { setTimeout, clearTimeout }
    useFakeTimers(config)
    const fake = { setTimeout, clearTimeout }
    const frames = new Set<unknown>()
    if (fake.setTimeout !== real.setTimeout) {
      globalThis.setTimeout = ((run: () => void, delay?: number, ...rest: []) => {
        if (delay !== FRAME_MS) return fake.setTimeout(run, delay, ...rest)
        const frame = real.setTimeout(run, delay)
        frames.add(frame)
        return frame
      }) as typeof setTimeout
    }
    if (fake.clearTimeout !== real.clearTimeout) {
      globalThis.clearTimeout = ((timer?: number) =>
        frames.delete(timer)
          ? real.clearTimeout(timer)
          : fake.clearTimeout(timer)) as typeof clearTimeout
    }
    return vi
  }
}
