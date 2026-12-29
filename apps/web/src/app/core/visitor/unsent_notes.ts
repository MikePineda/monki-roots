import { Injectable, signal } from '@angular/core'
import type { FeedbackNote } from '@monkiroots/shared'

/**
 * A note that could not be sent, one for each tree, so that nobody types it again. In
 * the memory of this tab and nowhere else; locking the tree forgets it (`TreeStore`).
 */
@Injectable({ providedIn: 'root' })
export class UnsentNotes {
  private readonly notes = signal<ReadonlyMap<string, FeedbackNote>>(new Map())

  /** Read in a template or a `computed`, it follows what is kept. */
  read(slug: string): FeedbackNote | null {
    return this.notes().get(slug) ?? null
  }

  keep(slug: string, note: FeedbackNote): void {
    this.notes.update((notes) => new Map(notes).set(slug, note))
  }

  forget(slug: string): void {
    if (!this.notes().has(slug)) return
    this.notes.update((notes) => {
      const left = new Map(notes)
      left.delete(slug)
      return left
    })
  }
}
