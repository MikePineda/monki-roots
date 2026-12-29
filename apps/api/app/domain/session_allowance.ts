/** How often one session may do each of these in an hour. */
export const HOURLY_ALLOWANCES = {
  /** Links made, withdrawn ones included. */
  invitations: 20,
  /** Times a visitor changes what they said about themselves. */
  visitor_changes: 30,
  /** Notes sent. */
  feedback: 10,
} as const

export type Allowance = keyof typeof HOURLY_ALLOWANCES

const HOUR_MS = 60 * 60 * 1000

/**
 * Counts what each session did in the last hour, in memory. A refused call does not
 * count and what is older than an hour is forgotten, so what is kept is bounded by the
 * sessions of the last hour and their allowances.
 */
export class SessionAllowance {
  readonly #now: () => number
  readonly #taken = new Map<string, number[]>()

  constructor(now: () => number) {
    this.#now = now
  }

  /** Counts one. The seconds to wait when it is one too many, else `null`. */
  take(what: Allowance, session: string): number | null {
    const now = this.#now()
    for (const [key, times] of this.#taken) {
      while (times.length > 0 && times[0] + HOUR_MS <= now) times.shift()
      if (times.length === 0) this.#taken.delete(key)
    }
    const key = `${what} ${session}`
    const times = this.#taken.get(key) ?? []
    if (times.length >= HOURLY_ALLOWANCES[what]) {
      return Math.ceil((times[0] + HOUR_MS - now) / 1000)
    }
    times.push(now)
    this.#taken.set(key, times)
    return null
  }
}
