import { DOCUMENT, DestroyRef, Injectable, inject } from '@angular/core'
import { SwUpdate } from '@angular/service-worker'
import { CLOCK } from '../clock'
import { isUnderControl } from './worker_control'

/** Somebody who goes back and forth between two apps does not ask the server each time. */
export const SHORTEST_PAUSE_MS = 5 * 60_000
/** For an app that stays open and in sight, or a tab that nobody goes back to. */
export const LOOK_EVERY_MS = 30 * 60_000

/**
 * When the app asks whether there is a newer build: as it starts, when somebody
 * comes back to it, and now and then while it stays open. The browser alone would
 * only ask as a page loads. What it finds arrives in `SwUpdate.versionUpdates`.
 */
@Injectable({ providedIn: 'root' })
export class BuildLookout {
  private readonly worker = inject(SwUpdate, { optional: true })
  private readonly document = inject(DOCUMENT)
  private readonly clock = inject(CLOCK)
  private readonly destroyRef = inject(DestroyRef)
  private lookedAt: number | null = null

  start(): void {
    if (!this.worker?.isEnabled) return
    const cameBack = () => {
      if (this.document.visibilityState === 'visible' && this.hasPaused()) this.look()
    }
    this.document.addEventListener('visibilitychange', cameBack)
    const timer = setInterval(() => this.look(), LOOK_EVERY_MS)
    this.destroyRef.onDestroy(() => {
      this.document.removeEventListener('visibilitychange', cameBack)
      clearInterval(timer)
    })
    this.look()
  }

  /** A look that cannot be answered does not count, so the next chance is taken. */
  private look(): void {
    const isOffline = this.document.defaultView?.navigator.onLine === false
    if (isOffline || !isUnderControl(this.document)) return
    this.lookedAt = this.now()
    // A check that fails is no news: there is another one later.
    this.worker?.checkForUpdate().catch(() => undefined)
  }

  private hasPaused(): boolean {
    return this.lookedAt === null || this.now() - this.lookedAt >= SHORTEST_PAUSE_MS
  }

  private now(): number {
    return this.clock().getTime()
  }
}
