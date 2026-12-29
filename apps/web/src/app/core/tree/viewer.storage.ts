import { DOCUMENT, Injectable, inject } from '@angular/core'

/** localStorage key of the person chosen as "me" in a tree. */
export const viewerStorageKey = (slug: string) => `monkiroots:viewer:${slug}`

/**
 * Remembers who looks at each tree: the id of a person, or `NOBODY_CHOSEN` after "not now".
 * Storage may be blocked: then nobody is remembered.
 */
@Injectable({ providedIn: 'root' })
export class ViewerStorage {
  private readonly document = inject(DOCUMENT)

  read(slug: string): string | null {
    try {
      return this.document.defaultView?.localStorage.getItem(viewerStorageKey(slug)) ?? null
    } catch {
      return null
    }
  }

  write(slug: string, personId: string): void {
    try {
      this.document.defaultView?.localStorage.setItem(viewerStorageKey(slug), personId)
    } catch {
      // Storage blocked: the choice lasts for this visit only.
    }
  }

  delete(slug: string): void {
    try {
      this.document.defaultView?.localStorage.removeItem(viewerStorageKey(slug))
    } catch {
      // Storage blocked: nothing was remembered.
    }
  }
}
