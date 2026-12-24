import { ToolError } from '#mcp/tool_error'

/** Tool calls one grant may have running at once. */
export const MAX_RUNNING_PER_GRANT = 3

/** Calls of one grant that may wait for a slot; one more is told to try again. */
export const MAX_WAITING_PER_GRANT = 10

/**
 * Tool calls the whole process runs at once, whatever the grant. The database is
 * not what runs out here: a tool reads one row and then works in memory, on the
 * one thread that also serves the app. So this bounds the snapshots that are being
 * read at the same time, which is where the memory goes.
 */
export const MAX_RUNNING_GLOBAL = 4

/** Calls the whole process lets wait; one more is told to try again. */
export const MAX_WAITING_GLOBAL = 50

/**
 * A slot goes back after this even if its work never ends. A tool that works holds the one
 * thread, so what is still pending then is a promise that nobody will settle: it takes no
 * time from the others, and four of them would shut everybody out.
 */
export const MAX_HELD_MS = 60_000

interface Slots {
  running: number
  waiting: (() => void)[]
}

/**
 * Bounds the work that the connections can pile up: the rate limit counts
 * calls per minute, not calls at the same time. Two bounds apply: MAX_RUNNING_PER_GRANT per
 * grant and MAX_RUNNING_GLOBAL for the process. Assistants do send a few
 * calls together, so the extra ones wait their turn instead of failing,
 * up to MAX_WAITING_PER_GRANT per grant and MAX_WAITING_GLOBAL in all.
 *
 * Fair: a freed slot goes to the grants with waiting calls in turn
 * (round-robin), one call each, so a grant with many waiting calls cannot
 * starve another. Within a grant, calls start in the order they came.
 * Counted around the work itself: a client that hangs up does not free the
 * slot early, only `MAX_HELD_MS` does. One that was still waiting leaves the line.
 */
export class ToolSlots {
  readonly #byGrant = new Map<number, Slots>()
  /** Grants with waiting calls, the next to be served first. */
  #turns: number[] = []
  #running = 0
  #waiting = 0

  constructor(private readonly maxHeldMs = MAX_HELD_MS) {}

  /** Grants with a call running or waiting (nothing is kept for the others). */
  get grants() {
    return this.#byGrant.size
  }

  /** Calls running in the process. */
  get running() {
    return this.#running
  }

  /** Calls waiting in the process. */
  get waiting() {
    return this.#waiting
  }

  /** Throws `abandoned` without starting the work once `signal` says that nobody waits for it. */
  async run<T>(grantId: number, work: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    if (signal?.aborted) throw ToolError.abandoned()
    const slots = this.#byGrant.get(grantId) ?? { running: 0, waiting: [] }

    if (slots.running < MAX_RUNNING_PER_GRANT && this.#running < MAX_RUNNING_GLOBAL) {
      this.#byGrant.set(grantId, slots)
      this.#start(slots)
    } else {
      if (slots.waiting.length >= MAX_WAITING_PER_GRANT) throw ToolError.busy()
      if (this.#waiting >= MAX_WAITING_GLOBAL) throw ToolError.busy()
      this.#byGrant.set(grantId, slots)
      // `#dispatch` counts the call as running before it resolves this.
      await this.#turn(grantId, slots, signal)
    }

    try {
      return await this.#atMost(work())
    } finally {
      slots.running -= 1
      this.#running -= 1
      if (slots.running === 0 && slots.waiting.length === 0) this.#byGrant.delete(grantId)
      this.#dispatch()
    }
  }

  #turn(grantId: number, slots: Slots, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
      const start = () => {
        signal?.removeEventListener('abort', leave)
        resolve()
      }
      const leave = () => {
        slots.waiting.splice(slots.waiting.indexOf(start), 1)
        this.#waiting -= 1
        if (slots.waiting.length === 0) {
          this.#turns = this.#turns.filter((id) => id !== grantId)
          if (slots.running === 0) this.#byGrant.delete(grantId)
        }
        reject(ToolError.abandoned())
      }
      signal?.addEventListener('abort', leave, { once: true })
      slots.waiting.push(start)
      this.#waiting += 1
      if (!this.#turns.includes(grantId)) this.#turns.push(grantId)
    })
  }

  async #atMost<T>(work: Promise<T>): Promise<T> {
    const late = Promise.withResolvers<never>()
    const timer = setTimeout(() => late.reject(ToolError.stuck()), this.maxHeldMs)
    try {
      return await Promise.race([work, late.promise])
    } finally {
      clearTimeout(timer)
    }
  }

  #start(slots: Slots) {
    slots.running += 1
    this.#running += 1
  }

  /**
   * Hands free slots to waiting calls: the first grant in turn that is under
   * its own cap gets one, then goes to the back of the line.
   */
  #dispatch() {
    while (this.#running < MAX_RUNNING_GLOBAL) {
      const index = this.#turns.findIndex(
        (grantId) => this.#byGrant.get(grantId)!.running < MAX_RUNNING_PER_GRANT
      )
      if (index === -1) return

      const [grantId] = this.#turns.splice(index, 1)
      const slots = this.#byGrant.get(grantId)!
      const next = slots.waiting.shift()!
      this.#waiting -= 1
      if (slots.waiting.length > 0) this.#turns.push(grantId)
      this.#start(slots)
      next()
    }
  }
}
