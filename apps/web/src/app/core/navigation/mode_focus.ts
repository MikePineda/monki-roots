import { Injectable } from '@angular/core'

/**
 * Each mode of a destination is a page with its own row of tabs. Whoever changes mode with
 * the keyboard is on a tab that goes away with its page: the row of the next page takes the
 * focus, once, so that the arrows go on from where they were.
 */
@Injectable({ providedIn: 'root' })
export class ModeFocus {
  private owed = false

  /** A tab was chosen: the tabs of the page that comes are to have the focus. */
  expect(): void {
    this.owed = true
  }

  /** True once after `expect()`. */
  take(): boolean {
    const owed = this.owed
    this.owed = false
    return owed
  }
}
