import { DOCUMENT, DestroyRef, Injectable, inject } from '@angular/core'
import { CLOCK } from '../clock'

/** Longer than this and somebody is reading, even without a touch. */
export const UNTOUCHED_FOR_MS = 20_000
/** Not `scroll`: the app scrolls by itself when it brings a reader back to their place. */
const TOUCHES = ['pointerdown', 'touchstart', 'wheel', 'keydown'] as const

/**
 * Whether the person has done nothing on this page load yet: it began a moment
 * ago, and there was no pointer, key or scroll. Loading it again then costs nothing.
 */
@Injectable({ providedIn: 'root' })
export class UntouchedPage {
  private readonly window = inject(DOCUMENT).defaultView
  private readonly clock = inject(CLOCK)
  private readonly destroyRef = inject(DestroyRef)
  private startedAt: number | null = null

  /** Called as the app starts: before that there is nothing to touch. */
  start(): void {
    this.startedAt = this.clock().getTime()
    const options = { capture: true, passive: true }
    const touched = () => {
      this.startedAt = null
      for (const touch of TOUCHES) this.window?.removeEventListener(touch, touched, options)
    }
    for (const touch of TOUCHES) this.window?.addEventListener(touch, touched, options)
    this.destroyRef.onDestroy(touched)
  }

  isUntouched(): boolean {
    return this.startedAt !== null && this.clock().getTime() - this.startedAt < UNTOUCHED_FOR_MS
  }
}
