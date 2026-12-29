import { pageInOrder } from './page_in_order'

/** Something by two numbers: its rank, and what tells it from another of the same rank. */
export interface Ranked {
  rank: number
  code: number
}

/**
 * Many ranked things of which a page is shown and thousands are only counted. Each one
 * is offered as two numbers and kept as two numbers: nothing is made for one that is not
 * on the page that is asked for, and a page costs the same whatever its number.
 */
export class RankedPages {
  readonly #ranks: number[] = []
  readonly #codes: number[] = []

  /** How many were offered in all. */
  get total(): number {
    return this.#ranks.length
  }

  offer(rank: number, code: number): void {
    this.#ranks.push(rank)
    this.#codes.push(code)
  }

  /** `count` of them from position `from`: the lowest rank first, then the lowest code. */
  page(from: number, count: number): Ranked[] {
    const [ranks, codes] = [this.#ranks, this.#codes]
    const all = ranks.map((_, at) => at)
    return pageInOrder(all, from, count, (a, b) => ranks[a] - ranks[b] || codes[a] - codes[b]).map(
      (at) => ({ rank: ranks[at], code: codes[at] })
    )
  }
}
