import { DOCUMENT, Injectable, inject, signal } from '@angular/core'

const PREFIX = 'monkiroots:by-link:'

/** localStorage key that says this device came into a tree by a link. */
export const cameByLinkKey = (slug: string) => `${PREFIX}${slug}`

/**
 * Whether this device came into a tree by a link, and has not come in with its passphrase
 * since: what the server says of an open tree, for when it cannot be asked or the tree is
 * closed. It is a yes by the slug of the tree, without the link, a name or a date, and it
 * stays when the tree is closed: the way back is a link then too. Where nothing can be
 * stored it lasts as long as the page.
 */
@Injectable({ providedIn: 'root' })
export class CameByLink {
  private readonly window = inject(DOCUMENT).defaultView
  /** What this page found out, which counts before what is stored. */
  private readonly found = signal<ReadonlyMap<string, boolean>>(new Map())

  /** Read in a `computed`, it is followed. */
  has(slug: string): boolean {
    return this.found().get(slug) ?? this.stored(slug)
  }

  remember(slug: string): void {
    this.set(slug, true)
    try {
      this.window?.localStorage.setItem(cameByLinkKey(slug), '1')
    } catch {
      // Storage blocked: the page remembers it.
    }
  }

  forget(slug: string): void {
    this.set(slug, false)
    try {
      this.window?.localStorage.removeItem(cameByLinkKey(slug))
    } catch {
      // Storage blocked: nothing was saved.
    }
  }

  private set(slug: string, is: boolean): void {
    this.found.update((found) => new Map(found).set(slug, is))
  }

  private stored(slug: string): boolean {
    try {
      return this.window?.localStorage.getItem(cameByLinkKey(slug)) === '1'
    } catch {
      return false
    }
  }
}
