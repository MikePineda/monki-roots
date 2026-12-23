/** Counts by text, and which one leads: the first in alphabetical order among equals. Nothing is sorted. */
export class LeadingCount {
  readonly #counts = new Map<string, number>()
  #leader: string | null = null
  #count = 0

  /** `null` until something is added. */
  get leader(): string | null {
    return this.#leader
  }

  /** Of the leader. */
  get count(): number {
    return this.#count
  }

  /** `more` is one at least: a count that only grows needs no second look at the others. */
  add(text: string, more: number): void {
    const count = (this.#counts.get(text) ?? 0) + more
    this.#counts.set(text, count)
    if (count > this.#count || (count === this.#count && text < this.#leader!)) {
      this.#leader = text
      this.#count = count
    }
  }
}
