import { DestroyRef, DOCUMENT, Injectable, inject } from '@angular/core'

const PREFIX = 'monkiroots:viewer:'

/** localStorage key of the person chosen as "me" in a tree. */
export const viewerStorageKey = (slug: string) => `${PREFIX}${slug}`

/**
 * Remembers who looks at each tree: the id of a person, or `NOBODY_CHOSEN` after "not now".
 * Storage may be blocked: then the answer is kept in memory and lasts for this visit.
 */
@Injectable({ providedIn: 'root' })
export class ViewerStorage {
  private readonly window = inject(DOCUMENT).defaultView
  private readonly destroyed = inject(DestroyRef)
  /** Only what the storage did not take. */
  private readonly unsaved = new Map<string, string>()

  read(slug: string): string | null {
    const unsaved = this.unsaved.get(slug)
    if (unsaved !== undefined) return unsaved
    try {
      return this.window?.localStorage.getItem(viewerStorageKey(slug)) ?? null
    } catch {
      return null
    }
  }

  write(slug: string, personId: string): void {
    try {
      const storage = this.window?.localStorage
      if (storage === undefined) throw new Error('No storage')
      storage.setItem(viewerStorageKey(slug), personId)
      this.unsaved.delete(slug)
    } catch {
      // Storage blocked: the choice lasts for this visit only.
      this.unsaved.set(slug, personId)
    }
  }

  delete(slug: string): void {
    this.unsaved.delete(slug)
    try {
      this.window?.localStorage.removeItem(viewerStorageKey(slug))
    } catch {
      // Storage blocked: nothing was saved.
    }
  }

  /** Tells what another tab of this browser has just answered for a tree. */
  answeredElsewhere(tell: (slug: string, answer: string) => void): void {
    const window = this.window
    if (!window) return
    const listener = ({ key, newValue, storageArea }: StorageEvent) => {
      if (key === null || newValue === null || !key.startsWith(PREFIX)) return
      if (storageArea === readStorage(window)) tell(key.slice(PREFIX.length), newValue)
    }
    window.addEventListener('storage', listener)
    this.destroyed.onDestroy(() => window.removeEventListener('storage', listener))
  }
}

function readStorage(window: Window): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}
