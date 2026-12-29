import { Injectable, inject, signal, untracked } from '@angular/core'
import type { FeedbackNote } from '@monkiroots/shared'
import { UnfinishedWork } from '../app_update/unfinished_work'

interface KeptNote {
  note: FeedbackNote
  mayHaveArrived: boolean
}

/**
 * A note that could not be sent, one for each tree, so that nobody types it again. In
 * the memory of this tab and nowhere else; locking the tree forgets it (`TreeStore`). A
 * new build does not load the page by itself while there is one: it would be lost.
 */
@Injectable({ providedIn: 'root' })
export class UnsentNotes {
  private readonly work = inject(UnfinishedWork)
  /** Says that no note is kept any more, while one is. */
  private done: (() => void) | null = null
  private readonly notes = signal<ReadonlyMap<string, KeptNote>>(new Map())

  /** Read in a template or a `computed`, it follows what is kept. */
  read(slug: string): FeedbackNote | null {
    return this.notes().get(slug)?.note ?? null
  }

  /** It left the device once and no answer came: another try may make it arrive twice. */
  mayHaveArrived(slug: string): boolean {
    return this.notes().get(slug)?.mayHaveArrived ?? false
  }

  /** What may have arrived stays so, however the note is changed or refused later. */
  keep(slug: string, note: FeedbackNote, mayHaveArrived = false): void {
    const kept = {
      note,
      mayHaveArrived: mayHaveArrived || untracked(() => this.mayHaveArrived(slug)),
    }
    this.notes.update((notes) => new Map(notes).set(slug, kept))
    this.done ??= this.work.begin()
  }

  forget(slug: string): void {
    if (!this.notes().has(slug)) return
    this.notes.update((notes) => {
      const left = new Map(notes)
      left.delete(slug)
      return left
    })
    if (this.notes().size > 0) return
    this.done?.()
    this.done = null
  }
}
