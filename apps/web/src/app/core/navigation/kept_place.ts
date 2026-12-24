import { DOCUMENT, Injectable, inject } from '@angular/core'

/** sessionStorage key: how far down the page was when the app loaded it again. A number, no address. */
export const PLACE_KEY = 'monkiroots:place'

/**
 * How far down the reader was when the app loaded the page again by itself. The
 * browser does not bring them back, because the router looks after the scroll.
 * It is read as the app starts, so it never reaches a later page.
 */
@Injectable({ providedIn: 'root' })
export class KeptPlace {
  private readonly window = inject(DOCUMENT).defaultView
  private top = this.readOnce()

  /** Right before the page loads again. */
  keep(): void {
    try {
      this.window?.sessionStorage.setItem(PLACE_KEY, String(Math.round(this.window.scrollY)))
    } catch {
      // Storage blocked: the page starts at its top.
    }
  }

  /** 0 the second time, and when nothing was kept. */
  take(): number {
    const { top } = this
    this.top = 0
    return top
  }

  private readOnce(): number {
    try {
      const kept = Number(this.window?.sessionStorage.getItem(PLACE_KEY))
      this.window?.sessionStorage.removeItem(PLACE_KEY)
      return Number.isFinite(kept) ? kept : 0
    } catch {
      return 0
    }
  }
}
