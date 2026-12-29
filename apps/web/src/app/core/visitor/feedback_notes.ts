import { Injectable, inject } from '@angular/core'
import type { FeedbackNote, FeedbackReceipt } from '@monkiroots/shared'
import { noteToSend } from '../../domain/visitor/note_to_send'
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

  /**
   * The text goes as the server would keep it (`noteToSend`). One with nothing to see in
   * it, or longer than the server takes, is `invalid` and asks the server nothing; the
   * long one stays in `unsent`, for whoever wrote it to shorten.
   */
  async send(slug: string, note: FeedbackNote): Promise<SentNote> {
    const toSend = noteToSend(note)
    if (toSend.kind === 'empty') return { kind: 'invalid' }
    if (toSend.kind === 'tooLong') {
      this.notes.keep(slug, note)
      return { kind: 'invalid' }
    }
    const answered = await this.requests.write<FeedbackReceipt>(
      ...(['POST', slug, '/feedback'] as const),
      toSend.note
    )
    if (answered.ok) {
      this.notes.forget(slug)
      return { kind: 'sent', receipt: answered.value }
    }
    // A tree that is closed keeps nothing typed in it.
    if (answered.refusal.kind === 'locked') this.notes.forget(slug)
    else this.notes.keep(slug, toSend.note)
    return answered.refusal
  }

  /** The note of a tree that was not sent, or `null`. It follows what happens to it. */
  unsent(slug: string): FeedbackNote | null {
    return this.notes.read(slug)
  }

  /** What somebody was writing and did not send, as they typed it. Nothing to see in it is no note. */
  keep(slug: string, note: FeedbackNote): void {
    if (noteToSend(note).kind === 'empty') this.notes.forget(slug)
    else this.notes.keep(slug, note)
  }

  /** Whoever wrote it gave up on it. */
  discard(slug: string): void {
    this.notes.forget(slug)
  }
}
