import { DOCUMENT, Injectable, inject } from '@angular/core'

const PREFIX = 'monkiroots:visitor-answer:'

/** localStorage key of what a visitor said about themselves and the server does not have yet. */
export const waitingAnswerKey = (slug: string) => `${PREFIX}${slug}`

/**
 * Where an answer waits for a connection: one text for each tree, the last one said.
 * Kept in `localStorage`, so that closing the app loses nothing, and in memory when the
 * storage is blocked. It holds a typed name: locking the tree deletes it (`TreeStore`),
 * like everything else of that tree on this device. It knows nothing of what the text is.
 */
@Injectable({ providedIn: 'root' })
export class WaitingAnswers {
  private readonly window = inject(DOCUMENT).defaultView
  /** Only what the storage did not take. */
  private readonly unsaved = new Map<string, string>()

  read(slug: string): string | null {
    const unsaved = this.unsaved.get(slug)
    if (unsaved !== undefined) return unsaved
    try {
      return this.window?.localStorage.getItem(waitingAnswerKey(slug)) ?? null
    } catch {
      return null
    }
  }

  write(slug: string, text: string): void {
    try {
      const storage = this.window?.localStorage
      if (storage === undefined) throw new Error('No storage')
      storage.setItem(waitingAnswerKey(slug), text)
      this.unsaved.delete(slug)
    } catch {
      // Storage blocked: the answer waits for as long as this visit lasts.
      this.unsaved.set(slug, text)
    }
  }

  delete(slug: string): void {
    this.unsaved.delete(slug)
    try {
      this.window?.localStorage.removeItem(waitingAnswerKey(slug))
    } catch {
      // Storage blocked: nothing was saved.
    }
  }
}
