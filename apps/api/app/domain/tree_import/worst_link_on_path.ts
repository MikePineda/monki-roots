/** A link of the climb: its place on the path, its child and how impossible its dates are. */
export interface PathLink {
  position: number
  child: number
  /** Years by which the parent is younger than the child. */
  gap: number
}

/** The larger gap is worse; between equal ones, the smaller child. */
export function isWorse(link: PathLink, other: PathLink): boolean {
  return link.gap > other.gap || (link.gap === other.gap && link.child < other.child)
}

/**
 * The impossible links of the path that is being climbed, ready to tell the worst
 * one from any position to the end without reading the path again.
 *
 * The first `#length` links are a ladder: each is worse than all that come after
 * it on the path. A new link takes the place of the ones it is worse than. Only
 * one of them is overwritten, so taking the link back restores the ladder.
 */
export class WorstLinkOnPath {
  readonly #ladder: PathLink[] = []
  readonly #undo: { position: number; at: number; length: number; replaced?: PathLink }[] = []
  #length = 0

  push(link: PathLink): void {
    const at = this.#firstWhere((other) => isWorse(link, other))
    this.#undo.push({
      position: link.position,
      at,
      length: this.#length,
      replaced: this.#ladder[at],
    })
    this.#ladder[at] = link
    this.#length = at + 1
  }

  /** Forgets the links from `position` on. */
  shortenTo(position: number): void {
    while (this.#undo.length > 0 && this.#undo[this.#undo.length - 1].position >= position) {
      const { at, length, replaced } = this.#undo.pop()!
      if (replaced !== undefined) this.#ladder[at] = replaced
      this.#length = length
    }
  }

  worstFrom(position: number): PathLink | null {
    const at = this.#firstWhere((link) => link.position >= position)
    return at < this.#length ? this.#ladder[at] : null
  }

  /** Index of the first rung that passes; every one after it must pass too. */
  #firstWhere(passes: (link: PathLink) => boolean): number {
    let low = 0
    let high = this.#length
    while (low < high) {
      const middle = (low + high) >>> 1
      if (passes(this.#ladder[middle])) high = middle
      else low = middle + 1
    }
    return low
  }
}
