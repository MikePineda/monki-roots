/** Something by two numbers: its rank, and what tells it from another of the same rank. */
export interface Ranked {
  rank: number
  code: number
}

/**
 * The lowest of many ranked things, in order, without keeping the others: for a list of
 * which a page is shown and thousands are only counted. Each one is offered as two
 * numbers, and nothing is made for one that is not among the first.
 */
export class LowestRanked {
  /** How many were offered in all. */
  total = 0
  readonly #lowest: Ranked[] = []

  constructor(private readonly count: number) {}

  offer(rank: number, code: number): void {
    this.total++
    const lowest = this.#lowest
    if (this.count <= 0) return
    if (lowest.length === this.count && !isBefore(rank, code, lowest[this.count - 1])) return
    let at = lowest.length === this.count ? this.count - 1 : lowest.length
    for (; at > 0 && isBefore(rank, code, lowest[at - 1]); at--) lowest[at] = lowest[at - 1]
    lowest[at] = { rank, code }
  }

  /** The lowest rank first, then the lowest code. */
  inOrder(): readonly Ranked[] {
    return this.#lowest
  }
}

function isBefore(rank: number, code: number, other: Ranked): boolean {
  return rank < other.rank || (rank === other.rank && code < other.code)
}
