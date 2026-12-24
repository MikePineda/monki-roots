interface Window {
  endsAt: number
  calls: number
}

/**
 * Counts calls per key in windows of one minute, in memory. A refused call does
 * not count, and a window that ended is forgotten, so what is kept is bounded by
 * the addresses of the last minute.
 */
export class RateLimiter {
  static readonly WINDOW_MS = 60_000
  readonly #now: () => number
  readonly #windows = new Map<string, Window>()

  constructor(now: () => number) {
    this.#now = now
  }

  /** Counts one call. The seconds to wait when it is one too many, else `null`. */
  take(key: string, callsPerMinute: number): number | null {
    const now = this.#now()
    // The oldest window is the first of the map, and all are as long.
    for (const [old, { endsAt }] of this.#windows) {
      if (endsAt > now) break
      this.#windows.delete(old)
    }
    const window = this.#windows.get(key)
    if (window === undefined) {
      this.#windows.set(key, { endsAt: now + RateLimiter.WINDOW_MS, calls: 1 })
      return null
    }
    if (window.calls >= callsPerMinute) return Math.ceil((window.endsAt - now) / 1000)
    window.calls++
    return null
  }
}
