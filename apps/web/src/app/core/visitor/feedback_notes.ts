import { Injectable, inject } from '@angular/core'
import type { FeedbackNote, FeedbackReceipt } from '@monkiroots/shared'
import type { Refusal } from '../../domain/visitor/refusal'
import { TreeRequests } from './tree_requests'
import { UnsentNotes } from './unsent_notes'

/**
 * How sending a note ended. `tooMany` with its wait, `full` when the tree holds as many
 * notes as it may until its keeper handles some, `invalid` for a text the server cannot
 * keep (none, too long, or about somebody the tree does not have), `offline`, `locked`.
 */
export type SentNote = { kind: 'sent'; receipt: FeedbackReceipt } | Refusal

/**
 * "Something is not right": a note from anybody inside a tree to whoever keeps it
 * (`POST /feedback`), about a person, from a kind of page, or about the tree as a whole
 * (`personId` and `page` both `null`). A note that was not sent stays in `unsent` with
 * its text, for another try; nothing is retried by itself. No method rejects.
 */
@Injectable({ providedIn: 'root' })
export class FeedbackNotes {
  private readonly requests = inject(TreeRequests)
  private readonly notes = inject(UnsentNotes)

  /** The text goes as it was typed, less the spaces around it. */
  async send(slug: string, note: FeedbackNote): Promise<SentNote> {
    const typed: FeedbackNote = { ...note, text: note.text.trim() }
    // Nothing to send, and nothing to keep.
    if (typed.text === '') return { kind: 'invalid' }
    const answered = await this.requests.write<FeedbackReceipt>('POST', slug, '/feedback', typed)
    if (answered.ok) {
      this.notes.forget(slug)
      return { kind: 'sent', receipt: answered.value }
    }
    // A tree that is closed keeps nothing typed in it.
    if (answered.refusal.kind === 'locked') this.notes.forget(slug)
    else this.notes.keep(slug, typed)
    return answered.refusal
  }

  /** The note of a tree that was not sent, or `null`. It follows what happens to it. */
  unsent(slug: string): FeedbackNote | null {
    return this.notes.read(slug)
  }

  /** Whoever wrote it gave up on it. */
  discard(slug: string): void {
    this.notes.forget(slug)
  }
}
