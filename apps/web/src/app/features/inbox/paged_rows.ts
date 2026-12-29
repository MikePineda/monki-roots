import { computed, signal } from '@angular/core'
import type { Refusal } from '../../domain/visitor/refusal'

/** A page of rows as the server gives it, or why there is none. */
export type RowsRead<T> =
  { kind: 'rows'; rows: readonly T[]; perPage: number; total: number } | Refusal

/** No answer came, or it was no use. */
export type ReadProblem = 'offline' | 'failed'

/**
 * The rows of a list that the server gives in pages, as far as they were asked for. Every
 * reading begins at the first page: rows arrive on top and go meanwhile, and a page alone
 * would repeat one or miss one. What was read stays while the next reading is on its way and
 * when it fails (`problem`). They live here, in the memory of the page that shows them.
 */
export class PagedRows<T extends { id: number }> {
  private readonly read = signal<readonly T[] | null>(null)
  private readonly total = signal(0)
  /** Up to which page they were read. */
  private pages = 1
  /** Grows with every reading and every change made here: an older answer is dropped. */
  private asked = 0

  readonly rows = computed(() => this.read() ?? [])
  readonly count = this.total.asReadonly()
  readonly hasMore = computed(() => this.rows().length < this.total())
  readonly problem = signal<ReadProblem | null>(null)
  readonly isAdding = signal(false)
  readonly state = computed(() =>
    this.read() !== null ? 'listed' : (this.problem() ?? ('loading' as const))
  )

  constructor(
    private readonly readPage: (page: number) => Promise<RowsRead<T>>,
    /** The tree is not open to its keeper here any more. */
    private readonly shut: () => void
  ) {}

  refresh(): Promise<void> {
    return this.readUpTo(this.pages)
  }

  /** One page more. Gives the first row that was not there, if any came. */
  async more(): Promise<T | undefined> {
    const known = new Set(this.rows().map(({ id }) => id))
    this.isAdding.set(true)
    await this.readUpTo(this.pages + 1)
    this.isAdding.set(false)
    const rows = this.rows()
    // What arrived on top meanwhile is new too, and is not what was asked for.
    return rows[rows.map(({ id }) => known.has(id)).lastIndexOf(true) + 1]
  }

  /** A row was changed on the server. */
  replace(row: T): void {
    this.asked++
    this.read.update((rows) => rows && rows.map((one) => (one.id === row.id ? row : one)))
  }

  /** A row is no longer on the server. */
  drop(id: number): void {
    if (!this.has(id)) return
    this.asked++
    this.read.update((rows) => rows && rows.filter((one) => one.id !== id))
    this.total.update((total) => Math.max(0, total - 1))
  }

  has(id: number): boolean {
    return this.rows().some((one) => one.id === id)
  }

  private async readUpTo(pages: number): Promise<void> {
    const asked = ++this.asked
    const rows = new Map<number, T>()
    let total = 0
    for (let page = 1; page <= pages; page++) {
      const answer = await this.readPage(page)
      if (asked !== this.asked) return
      if (answer.kind !== 'rows') {
        this.refused(answer)
        return
      }
      for (const row of answer.rows) if (!rows.has(row.id)) rows.set(row.id, row)
      total = answer.total
      if (page * answer.perPage >= total) break
    }
    this.pages = pages
    this.problem.set(null)
    this.total.set(total)
    this.read.set([...rows.values()])
  }

  private refused({ kind }: Refusal): void {
    if (kind === 'locked' || kind === 'keeperOnly') {
      this.read.set(null)
      this.total.set(0)
      this.shut()
      return
    }
    this.problem.set(kind === 'offline' ? 'offline' : 'failed')
  }
}
