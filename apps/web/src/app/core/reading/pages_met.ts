import { DOCUMENT, Injectable, inject } from '@angular/core'

const KEY = 'monkiroots:pages-met'

/**
 * Which pages somebody has opened on this device, so that "Cómo leer esta página" is open
 * the first time and folded from then on. Only the names of the pages, for every tree
 * together: nothing about a tree. Storage may be blocked: then it lasts for this visit.
 */
@Injectable({ providedIn: 'root' })
export class PagesMet {
  private readonly document = inject(DOCUMENT)
  private readonly met = new Set(this.read())

  /** Those left open during this visit, which going back finds as they were. */
  private readonly open = new Set<string>()

  leave(page: string, isOpen: boolean): void {
    if (isOpen) this.open.add(page)
    else this.open.delete(page)
  }

  /** Going back has to find the page as tall as it was, or the place on it is another one. */
  wasLeftOpen(page: string): boolean {
    return this.open.has(page)
  }

  /** Whether this is the first time, which only the first question hears. */
  meet(page: string): boolean {
    if (this.met.has(page)) return false
    this.met.add(page)
    try {
      this.document.defaultView?.localStorage.setItem(KEY, [...this.met].join(' '))
    } catch {
      // Storage blocked: nothing to remember.
    }
    return true
  }

  private read(): string[] {
    try {
      const kept = this.document.defaultView?.localStorage.getItem(KEY)
      return kept?.split(' ').filter((page) => page !== '') ?? []
    } catch {
      return []
    }
  }
}
