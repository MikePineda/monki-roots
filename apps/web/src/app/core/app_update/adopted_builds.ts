import { DOCUMENT, Injectable, inject } from '@angular/core'

/** sessionStorage key: the builds this tab has already loaded itself again for. */
export const ADOPTED_KEY = 'monkiroots:adopted'

/**
 * The builds this tab was loaded again for, by their hash. It is what makes a loop
 * impossible: a build that did not take the first time is not tried a second one.
 */
@Injectable({ providedIn: 'root' })
export class AdoptedBuilds {
  private readonly window = inject(DOCUMENT).defaultView

  /** False for a build that was tried already, and when this tab could not remember it. */
  isNew(hash: string): boolean {
    const adopted = this.read()
    return adopted !== null && !adopted.includes(hash) && this.write(adopted)
  }

  /** Before the page loads again. False means that it must not. */
  remember(hash: string): boolean {
    const adopted = this.read()
    return adopted !== null && !adopted.includes(hash) && this.write([...adopted, hash])
  }

  /** `null` when the storage cannot be read. */
  private read(): string[] | null {
    try {
      const kept = this.window?.sessionStorage.getItem(ADOPTED_KEY)
      return kept ? kept.split(' ') : []
    } catch {
      return null
    }
  }

  private write(adopted: string[]): boolean {
    const text = adopted.join(' ')
    try {
      this.window?.sessionStorage.setItem(ADOPTED_KEY, text)
      return this.window?.sessionStorage.getItem(ADOPTED_KEY) === text
    } catch {
      return false
    }
  }
}
