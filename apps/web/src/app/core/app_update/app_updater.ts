import { DOCUMENT, Injectable, inject, signal } from '@angular/core'
import { SwUpdate } from '@angular/service-worker'
import { PAGE_RELOAD } from './page_reload'

/** sessionStorage key: this tab has already reloaded by itself to update. */
export const UPDATED_KEY = 'monkiroots:updated'

/** Nobody looks at "updating" for longer. An update that takes more still arrives. */
const LONGEST_WAIT_MS = 5_000

export type UpdateStatus =
  | 'idle'
  /** Looking for a newer app, or about to reload into it. */
  | 'updating'
  /** There is none to be had: only the person can do something. */
  | 'unavailable'

/** Replaces this copy of the app with a newer one, for when it is too old for what the server sends. */
@Injectable({ providedIn: 'root' })
export class AppUpdater {
  private readonly worker = inject(SwUpdate, { optional: true })
  private readonly document = inject(DOCUMENT)
  private readonly reloadPage = inject(PAGE_RELOAD)
  private readonly current = signal<UpdateStatus>('idle')

  readonly status = this.current.asReadonly()

  /** Reloads into a newer app when there is one, once in the life of a tab. Never rejects. */
  async update(): Promise<void> {
    if (this.current() === 'updating') return
    const { worker } = this
    if (!worker?.isEnabled || !this.isControlled() || this.hasReloaded()) {
      this.current.set('unavailable')
      return
    }
    this.current.set('updating')
    let timer: ReturnType<typeof setTimeout> | undefined
    const tooLong = new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), LONGEST_WAIT_MS)
    })
    const isReloading = await Promise.race([this.reloadIntoNewer(worker), tooLong])
    clearTimeout(timer)
    if (!isReloading) this.current.set('unavailable')
  }

  /** What the person can always do. */
  reload(): void {
    this.reloadPage()
  }

  /** Also reloads after `update` gave up waiting: a download can be slow. */
  private async reloadIntoNewer(worker: SwUpdate): Promise<boolean> {
    try {
      // The check says no about a build that is already here and waits for its turn;
      // activating tells whether this page was behind.
      await worker.checkForUpdate()
      if (!(await worker.activateUpdate()) || !this.markReloaded()) return false
    } catch {
      return false
    }
    this.reloadPage()
    return true
  }

  /** Without a service worker in control nobody answers, and the page came from the server. */
  private isControlled(): boolean {
    return Boolean(this.document.defaultView?.navigator.serviceWorker?.controller)
  }

  private hasReloaded(): boolean {
    try {
      return this.document.defaultView?.sessionStorage.getItem(UPDATED_KEY) !== null
    } catch {
      return true
    }
  }

  /** False the second time, and when it cannot be remembered: reloading then could go on for ever. */
  private markReloaded(): boolean {
    if (this.hasReloaded()) return false
    try {
      this.document.defaultView?.sessionStorage.setItem(UPDATED_KEY, '1')
      return this.document.defaultView?.sessionStorage.getItem(UPDATED_KEY) === '1'
    } catch {
      return false
    }
  }
}
