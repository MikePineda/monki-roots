import { Injectable, inject, signal } from '@angular/core'
import type {
  FeedbackEntry,
  FeedbackPageOfEntries,
  FeedbackState,
  FeedbackStateChange,
  VisitorPage,
} from '@monkiroots/shared'
import type { Refusal } from '../../domain/visitor/refusal'
import { TreeGate } from '../tree/tree_gate'
import { TreeRequests, type Answered } from './tree_requests'

export type VisitorsRead = ({ kind: 'visitors' } & VisitorPage) | Refusal
export type NotesRead = ({ kind: 'notes' } & FeedbackPageOfEntries) | Refusal
/** `isWhole` is false when the tree has more notes than were read: there are `count` at least. */
export type NewNotesCounted = { kind: 'counted'; count: number; isWhole: boolean } | Refusal
export type NoteMarked = { kind: 'marked'; note: FeedbackEntry } | Refusal
/** `gone`: somebody erased it before. */
export type RowErased = { kind: 'erased' } | Refusal

/** How many pages of notes are read to count the new ones: 500 notes, newest first. */
const PAGES_COUNTED = 10

/**
 * What whoever keeps a tree reads and tidies: who came in and what they said about
 * themselves, and the notes they sent. Only for the browser that the summary of the tree
 * calls its keeper (`TreeGate.keeperOf`): for anybody else every method answers
 * `keeperOnly` and asks the server nothing. No method rejects.
 */
@Injectable({ providedIn: 'root' })
export class KeeperInbox {
  private readonly requests = inject(TreeRequests)
  private readonly gate = inject(TreeGate)
  /** With how many times the gate had found a tree closed by then: a count does not outlive a lock. */
  private readonly counted = signal<{ slug: string; count: number; closed: number } | null>(null)

  /** Whether this browser keeps the tree on screen. */
  readonly isKeeper = this.gate.isKeeper

  /** Who came in, by their last answer first; pages from 1. */
  async visitors(slug: string, page = 1): Promise<VisitorsRead> {
    const answered = await this.asKeeper(slug, () =>
      this.requests.read<VisitorPage>(slug, '/visitors', { page })
    )
    return answered.ok ? { kind: 'visitors', ...answered.value } : answered.refusal
  }

  /** The notes, newest first, each with its state and what its sender said; pages from 1. */
  async notes(slug: string, page = 1): Promise<NotesRead> {
    const answered = await this.readNotes(slug, page)
    return answered.ok ? { kind: 'notes', ...answered.value } : answered.refusal
  }

  /**
   * How many notes nobody has opened yet. The server has no count of its own: the pages
   * are read one after another, up to ten of them. `newNotes` keeps the answer.
   */
  async countNew(slug: string): Promise<NewNotesCounted> {
    let count = 0
    for (let page = 1; ; page++) {
      const answered = await this.readNotes(slug, page)
      if (!answered.ok) return answered.refusal
      const { feedback, perPage, total } = answered.value
      count += feedback.filter(({ state }) => state === 'new').length
      const isWhole = page * perPage >= total || feedback.length === 0
      if (isWhole || page === PAGES_COUNTED) {
        // The tree may have been locked while the pages came: asKeeper refused then.
        this.counted.set({ slug, count, closed: this.gate.timesClosed(slug) })
        return { kind: 'counted', count, isWhole }
      }
    }
  }

  /**
   * The count of new notes of a tree as it was last counted, then kept right by what is
   * marked and erased here; `null` before the first count, and again once the tree was
   * locked: what its keeper read is nothing a later visitor of this browser may see.
   */
  newNotes(slug: string): number | null {
    const counted = this.counted()
    const isCurrent =
      counted?.slug === slug &&
      counted.closed === this.gate.timesClosed(slug) &&
      this.gate.keeperOf() === slug
    return isCurrent ? counted.count : null
  }

  /** Marks a note seen or done, or new again. Takes the note as it was read, for the count. */
  async mark(slug: string, note: FeedbackEntry, state: FeedbackState): Promise<NoteMarked> {
    const answered = await this.asKeeper(slug, () =>
      this.requests.write<FeedbackEntry>(...(['PATCH', slug, `/feedback/${note.id}`] as const), {
        state,
      } satisfies FeedbackStateChange)
    )
    if (!answered.ok) return answered.refusal
    this.recount(slug, Number(state === 'new') - Number(note.state === 'new'))
    return { kind: 'marked', note: answered.value }
  }

  /** Erases a note for good. */
  async eraseNote(slug: string, note: FeedbackEntry): Promise<RowErased> {
    const answered = await this.asKeeper(slug, () =>
      this.requests.write<null>('DELETE', slug, `/feedback/${note.id}`, null)
    )
    if (!answered.ok) return answered.refusal
    this.recount(slug, -Number(note.state === 'new'))
    return { kind: 'erased' }
  }

  /** Erases what a visitor said about themselves. Their notes stay, without a sender. */
  async eraseVisitor(slug: string, visitorId: number): Promise<RowErased> {
    const answered = await this.asKeeper(slug, () =>
      this.requests.write<null>('DELETE', slug, `/visitors/${visitorId}`, null)
    )
    return answered.ok ? { kind: 'erased' } : answered.refusal
  }

  private readNotes(slug: string, page: number): Promise<Answered<FeedbackPageOfEntries>> {
    return this.asKeeper(slug, () =>
      this.requests.read<FeedbackPageOfEntries>(slug, '/feedback', { page })
    )
  }

  private async asKeeper<T>(slug: string, ask: () => Promise<Answered<T>>): Promise<Answered<T>> {
    if (this.gate.keeperOf() !== slug) return { ok: false, refusal: { kind: 'keeperOnly' } }
    return ask()
  }

  private recount(slug: string, change: number): void {
    this.counted.update((counted) =>
      counted?.slug === slug ? { ...counted, count: Math.max(0, counted.count + change) } : counted
    )
  }
}
