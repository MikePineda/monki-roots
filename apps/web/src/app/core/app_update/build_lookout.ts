import { DOCUMENT, DestroyRef, Injectable, inject } from '@angular/core'
import { SwUpdate } from '@angular/service-worker'
import { CLOCK } from '../clock'
import { isUnderControl } from './worker_control'

/** Somebody who goes back and forth between two apps does not ask the server each time. */
export const SHORTEST_PAUSE_MS = 60_000
/** For an app that stays open and in sight. */
export const LOOK_EVERY_MS = 5 * 60_000

/**
 * When the app asks whether there is a newer build: as it starts, when somebody
 * comes back to it, and every few minutes while it stays in sight: a hidden tab asks
 * nobody. The browser alone would only ask as a page loads. What it finds arrives in `SwUpdate.versionUpdates`.
 */
@Injectable({ providedIn: 'root' })
export class BuildLookout {
  private readonly worker = inject(SwUpdate, { optional: true })
  private readonly document = inject(DOCUMENT)
  private readonly clock = inject(CLOCK)
  private readonly destroyRef = inject(DestroyRef)
  private lookedAt: number | null = null
  private timer: ReturnType<typeof setInterval> | undefined

  start(): void {
    if (!this.worker?.isEnabled) return
    const cameBack = () => {
      if (this.isInSight() && this.hasPaused()) this.look()
    }
    this.document.addEventListener('visibilitychange', cameBack)
    this.destroyRef.onDestroy(() => {
      this.document.removeEventListener('visibilitychange', cameBack)
      clearInterval(this.timer)
    })
    this.look()
  }

  /** A look that cannot be answered does not count, so the next chance is taken. */
  private look(): void {
    this.waitForTheNext()
    const isOffline = this.document.defaultView?.navigator.onLine === false
    if (isOffline || !isUnderControl(this.document)) return
    this.lookedAt = this.now()
    // A check that fails is no news: there is another one later.
    this.worker?.checkForUpdate().catch(() => undefined)
  }

  /** Counted from the last look, so that two never come right after each other. */
  private waitForTheNext(): void {
    clearInterval(this.timer)
    this.timer = setInterval(() => {
      if (this.isInSight()) this.look()
    }, LOOK_EVERY_MS)
  }

  private isInSight(): boolean {
    return this.document.visibilityState === 'visible'
  }

  private hasPaused(): boolean {
    return this.lookedAt === null || this.now() - this.lookedAt >= SHORTEST_PAUSE_MS
  }

  private now(): number {
    return this.clock().getTime()
  }
}
