import { DOCUMENT, Injectable, inject } from '@angular/core'

/** sessionStorage key: the build that the person said "not now" to in this tab. */
export const PUT_ASIDE_KEY = 'monkiroots:put-aside'

/** The last build somebody put aside in this tab, by its hash, also after a page load. */
@Injectable({ providedIn: 'root' })
export class PutAsideBuild {
  private readonly window = inject(DOCUMENT).defaultView

  /** `null` when there is none, or the storage cannot be read. */
  read(): string | null {
    try {
      return this.window?.sessionStorage.getItem(PUT_ASIDE_KEY) ?? null
    } catch {
      return null
    }
  }

  remember(hash: string): void {
    try {
      this.window?.sessionStorage.setItem(PUT_ASIDE_KEY, hash)
    } catch {
      // It holds until the page loads again.
    }
  }
}
