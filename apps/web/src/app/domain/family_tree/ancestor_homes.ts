import { NO_PERSON, type TreeGraph } from '@monkiroots/shared'

/** 0 to a father, 1 to a mother. */
export type ParentStep = 0 | 1

const UNSEEN = -1
const FOCUS = -2

/**
 * The one place where each ancestor of somebody is drawn in full: the nearest generation
 * that reaches them and, in it, the leftmost place. Wherever else a line reaches them there
 * is a reference to it. So a drawing has each person once, however many paths lead to them.
 *
 * It depends on the tree and on the focus alone, never on what was opened first. Generations
 * are worked out when somebody asks about them: a shallow drawing never walks a deep tree.
 */
export class AncestorHomes {
  /** By row: who they stand above, `UNSEEN` or `FOCUS`. */
  readonly #child: Int32Array
  readonly #step: Uint8Array
  /** The farthest generation worked out so far, from left to right. */
  #edge: number[]

  constructor(
    private readonly graph: TreeGraph,
    readonly focus: number
  ) {
    this.#child = new Int32Array(graph.persons.length).fill(UNSEEN)
    this.#step = new Uint8Array(graph.persons.length)
    this.#child[focus] = FOCUS
    this.#edge = [focus]
  }

  /** Whether the parent on that side of somebody drawn in full is drawn in full there. */
  isHome(child: number, step: ParentStep): boolean {
    const row = this.#parent(child, step)
    if (row === NO_PERSON) return false
    this.#reach(row)
    return this.#child[row] === child && this.#step[row] === step
  }

  /** The way up from the focus to their place; `null` for whoever is no ancestor. */
  stepsTo(row: number): string | null {
    this.#reach(row)
    if (this.#child[row] === UNSEEN) return null
    const steps: number[] = []
    for (let at = row; at !== this.focus; at = this.#child[at]) steps.push(this.#step[at])
    return steps.reverse().join('')
  }

  /** Who is drawn in full at the end of that way; `null` for nobody. */
  rowAt(steps: string): number | null {
    let row = this.focus
    for (const one of steps) {
      const step: ParentStep = one === '0' ? 0 : 1
      if (!this.isHome(row, step)) return null
      row = this.#parent(row, step)
    }
    return row
  }

  #parent(child: number, step: ParentStep): number {
    return (step === 0 ? this.graph.fatherOf : this.graph.motherOf)[child]
  }

  /** One generation after another until that person has a place, or nobody is left. */
  #reach(row: number): void {
    while (this.#child[row] === UNSEEN && this.#edge.length > 0) {
      const next: number[] = []
      for (const child of this.#edge) {
        for (const step of [0, 1] as const) {
          const parent = this.#parent(child, step)
          if (parent === NO_PERSON || this.#child[parent] !== UNSEEN) continue
          this.#child[parent] = child
          this.#step[parent] = step
          next.push(parent)
        }
      }
      this.#edge = next
    }
  }
}
