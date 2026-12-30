import { foldText } from '../folded_text.ts'
import { LeadingCount } from './leading_count.ts'

interface CountedText {
  readonly folded: string
  count: number
}

/** Counts texts that differ in case, accents and spaces as one. */
export class FoldedTally {
  /** By text as written: a tree repeats its texts, and folding one is the slow part. */
  readonly #texts = new Map<string, CountedText>()

  /** One person's texts: the same one twice counts once. Empty ones do not count. */
  add(texts: readonly string[]): void {
    if (texts.length === 1) this.addOnly(texts[0])
    else if (texts.length > 1) this.#addDifferent(texts)
  }

  /** The same for a person with one text. */
  addOnly(text: string): void {
    this.#counted(text).count++
  }

  /**
   * The text of at least two persons that most have, in its usual spelling.
   * Among equals the first in alphabetical order, both for texts and spellings.
   */
  mostShared(): { text: string; count: number } | null {
    const totals = new LeadingCount()
    for (const { folded, count } of this.#texts.values()) {
      if (folded !== '' && count > 0) totals.add(folded, count)
    }
    if (totals.count < 2) return null

    const spellings = new LeadingCount()
    for (const [text, { folded, count }] of this.#texts) {
      if (folded === totals.leader && count > 0)
        spellings.add(text.trim().replace(/\s+/g, ' '), count)
    }
    return { text: spellings.leader!, count: totals.count }
  }

  #addDifferent(texts: readonly string[]): void {
    const seen = new Set<string>()
    for (const text of texts) {
      const counted = this.#counted(text)
      if (seen.has(counted.folded)) continue
      seen.add(counted.folded)
      counted.count++
    }
  }

  #counted(text: string): CountedText {
    let counted = this.#texts.get(text)
    if (counted === undefined) {
      this.#texts.set(text, (counted = { folded: foldText(text), count: 0 }))
    }
    return counted
  }
}
