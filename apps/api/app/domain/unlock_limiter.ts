interface Limit {
  name: string
  attempts: number
  windowMs: number
}

const MINUTE_MS = 60_000

const PER_CLIENT: readonly Limit[] = [
  { name: 'minute', attempts: 5, windowMs: MINUTE_MS },
  { name: 'hour', attempts: 20, windowMs: 60 * MINUTE_MS },
]

/**
 * Against many clients at once. Far above what one client may use, and short:
 * whoever fills it must not keep the family out for long.
 */
const PER_TREE: readonly Limit[] = [{ name: 'minute', attempts: 100, windowMs: MINUTE_MS }]

export type UnlockAttempt =
  | { allowed: false; retryAfterSeconds: number }
  /** `succeeded` gives the attempt back: only failures count. */
  | { allowed: true; succeeded(): void }

/**
 * Counts failed unlocks in memory, per client and per tree. An attempt counts
 * from its start, not from its failure: checking a passphrase takes time, and
 * a burst sent at once would otherwise pass the limit together. Refused
 * attempts do not count, so memory is bounded: a tree takes 100 attempts a
 * minute, and none is remembered for more than an hour.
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
      ...PER_CLIENT.map((limit) => [`client ${limit.name} ${client}`, limit] as const),
      ...PER_TREE.map((limit) => [`tree ${limit.name} ${tree ?? 'unknown'}`, limit] as const),
    ]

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
