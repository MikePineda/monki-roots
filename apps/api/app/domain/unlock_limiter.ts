interface Limit {
  attempts: number
  windowMs: number
}

const PER_CLIENT: Limit = { attempts: 5, windowMs: 60_000 }
const PER_TREE: Limit = { attempts: 30, windowMs: 3_600_000 }

export type UnlockAttempt =
  | { allowed: false; retryAfterSeconds: number }
  /** `succeeded` gives the attempt back: only failures count. */
  | { allowed: true; succeeded(): void }

/**
 * Counts failed unlocks in memory, per client and per tree. An attempt counts
 * from its start, not from its failure: checking a passphrase takes time, and
 * a burst sent at once would otherwise pass the limit together. Refused
 * attempts do not count, so memory is bounded by the limits per tree.
 */
export class UnlockLimiter {
  readonly #now: () => number
  readonly #attempts = new Map<string, { limit: Limit; times: number[] }>()

  constructor(now: () => number) {
    this.#now = now
  }

  /** `tree` is `null` for a slug that does not exist: all of those share one count. */
  start(client: string, tree: number | null): UnlockAttempt {
    const now = this.#now()
    this.#forgetExpired(now)
    const keys = [
      [`client ${client}`, PER_CLIENT],
      [`tree ${tree ?? 'unknown'}`, PER_TREE],
    ] as const

    let waitMs = 0
    for (const [key, limit] of keys) {
      const times = this.#attempts.get(key)?.times ?? []
      if (times.length >= limit.attempts) waitMs = Math.max(waitMs, times[0] + limit.windowMs - now)
    }
    if (waitMs > 0) return { allowed: false, retryAfterSeconds: Math.ceil(waitMs / 1000) }

    for (const [key, limit] of keys) {
      const entry = this.#attempts.get(key) ?? { limit, times: [] }
      entry.times.push(now)
      this.#attempts.set(key, entry)
    }
    let isOpen = true
    return {
      allowed: true,
      succeeded: () => {
        if (!isOpen) return
        isOpen = false
        for (const [key] of keys) this.#giveBack(key, now)
      },
    }
  }

  #giveBack(key: string, time: number): void {
    const times = this.#attempts.get(key)?.times ?? []
    const at = times.indexOf(time)
    if (at !== -1) times.splice(at, 1)
  }

  #forgetExpired(now: number): void {
    for (const [key, { limit, times }] of this.#attempts) {
      while (times.length > 0 && times[0] + limit.windowMs <= now) times.shift()
      if (times.length === 0) this.#attempts.delete(key)
    }
  }
}
