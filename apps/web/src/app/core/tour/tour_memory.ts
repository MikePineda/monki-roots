import { DestroyRef, DOCUMENT, Injectable, inject, signal } from '@angular/core'

const PREFIX = 'monkiroots:tour:'

/** localStorage key that says a tree does not offer its tour any more. */
export const tourStorageKey = (slug: string) => `${PREFIX}${slug}`

/**
 * In which trees somebody took the tour on this device, or said no to it: there it is not
 * offered again. Closing a tree forgets it with the rest of the visit. Storage may be
 * blocked: then it lasts for this visit.
 */
@Injectable({ providedIn: 'root' })
export class TourMemory {
  private readonly window = inject(DOCUMENT).defaultView
  /** Only what the storage did not take. */
  private readonly unsaved = new Set<string>()
  /** Grows with every change, so that whoever asked asks again. */
  private readonly changes = signal(0)

  constructor() {
    const { window } = this
    const listener = ({ key }: StorageEvent) => {
      if (key === null || key.startsWith(PREFIX)) this.changed()
    }
    window?.addEventListener('storage', listener)
    inject(DestroyRef).onDestroy(() => window?.removeEventListener('storage', listener))
  }

  isOver(slug: string): boolean {
    this.changes()
    if (this.unsaved.has(slug)) return true
    try {
      return this.window?.localStorage.getItem(tourStorageKey(slug)) != null
    } catch {
      return false
    }
  }

  remember(slug: string): void {
    try {
      this.window?.localStorage.setItem(tourStorageKey(slug), 'over')
    } catch {
      this.unsaved.add(slug)
    }
    this.changed()
  }

  forget(slug: string): void {
    this.unsaved.delete(slug)
    try {
      this.window?.localStorage.removeItem(tourStorageKey(slug))
    } catch {
      // Storage blocked: nothing was saved.
    }
    this.changed()
  }

  private changed(): void {
    this.changes.update((times) => times + 1)
  }
}
