import { foldText } from '../folded_text.ts'
import { countOne, rankedCounts } from '../ranked_counts.ts'

/** Counts texts that differ in case, accents and spaces as one. */
export class FoldedTally {
  readonly #counts = new Map<string, number>()
  readonly #spellings = new Map<string, Map<string, number>>()

  /** One person's texts: the same one twice counts once. Empty ones do not count. */
  add(texts: readonly string[]): void {
    const folded = new Set<string>()
    for (const text of texts) {
      const key = foldText(text)
      if (key === '' || folded.has(key)) continue
      folded.add(key)
      countOne(this.#counts, key)
      const spellings = this.#spellings.get(key) ?? new Map<string, number>()
      this.#spellings.set(key, spellings)
      countOne(spellings, text.trim().replace(/\s+/g, ' '))
    }
  }

  /**
   * The text of at least two persons that most have, in its usual spelling.
   * Among equals the first in alphabetical order, both for texts and spellings.
   */
  mostShared(): { text: string; count: number } | null {
    const [winner] = rankedCounts(this.#counts)
    if (winner === undefined || winner[1] < 2) return null
    const [[text]] = rankedCounts(this.#spellings.get(winner[0])!)
    return { text, count: winner[1] }
  }
}
