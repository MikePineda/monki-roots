import { foldText } from '../folded_text.ts'
import { countOne } from '../ranked_counts.ts'
import { LeadingCount } from './leading_count.ts'

/** Counts texts that differ in case, accents and spaces as one. */
export class FoldedTally {
  /** By text as written: a tree repeats its texts, and folding one is the slow part. */
  readonly #counts = new Map<string, number>()

  /** One person's texts: the same one twice counts once. Empty ones do not count. */
  add(texts: readonly string[]): void {
    if (texts.length === 1) this.addOnly(texts[0])
    else if (texts.length > 1) this.#addDifferent(texts)
  }

  /** The same for a person with one text. */
  addOnly(text: string): void {
    countOne(this.#counts, text)
  }

  /**
   * The text of at least two persons that most have, in its usual spelling.
   * Among equals the first in alphabetical order, both for texts and spellings.
   */
  mostShared(): { text: string; count: number } | null {
    const texts = [...this.#counts.keys()]
    const foldedTexts = texts.map(foldText)
    const totals = new LeadingCount()
    for (const [at, folded] of foldedTexts.entries()) {
      if (folded !== '') totals.add(folded, this.#counts.get(texts[at])!)
    }
    if (totals.count < 2) return null

    const spellings = new LeadingCount()
    for (const [at, folded] of foldedTexts.entries()) {
      if (folded !== totals.leader) continue
      spellings.add(texts[at].trim().replace(/\s+/g, ' '), this.#counts.get(texts[at])!)
    }
    return { text: spellings.leader!, count: totals.count }
  }

  #addDifferent(texts: readonly string[]): void {
    const seen = new Set<string>()
    for (const text of texts) {
      const folded = foldText(text)
      if (seen.has(folded)) continue
      seen.add(folded)
      this.addOnly(text)
    }
  }
}
