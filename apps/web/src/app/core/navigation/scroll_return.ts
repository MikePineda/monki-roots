import { ApplicationRef, DOCUMENT, DestroyRef, Injectable, inject } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { Router, Scroll } from '@angular/router'
import { NEVER, switchMap, tap, timer } from 'rxjs'
import { KeptPlace } from './kept_place'

/** The router counts its navigations from here, in every page load. */
const FIRST_NAVIGATION = 1
/** How long after everything loaded a page may still grow into its place. */
const PATIENCE_MS = 2000
/** Whoever scrolls or types meanwhile decides. */
const TOUCHES = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

/**
 * The router restores the scroll of "back" as soon as the page is there, but
 * the pages of a tree get their content a moment later and are still too
 * short. This finishes the job when they have grown, and does the same after the
 * app loaded the page again by itself (`KeptPlace`).
 */
@Injectable({ providedIn: 'root' })
export class ScrollReturn {
  private readonly window = inject(DOCUMENT).defaultView!
  private readonly isStable = inject(ApplicationRef).isStable
  private stop: () => void = () => undefined

  constructor() {
    const kept = inject(KeptPlace)
    inject(DestroyRef).onDestroy(() => this.stop())
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (!(event instanceof Scroll)) return
        this.stop()
        const isFirst = event.routerEvent.id === FIRST_NAVIGATION
        const top = event.position?.[1] ?? (isFirst ? kept.take() : 0)
        if (top > 0) this.returnTo(top)
      })
  }

  private returnTo(top: number): void {
    const { window } = this
    const root = window.document.documentElement
    let isLoaded = false
    const attempt = () => {
      // The height is a whole number and the position is not.
      if (root.scrollHeight - window.innerHeight < Math.floor(top)) return
      window.scrollTo(0, top)
      // What still comes can go above the reader, and the browser then moves the page along
      // with what is on screen. The place is only right once everything is there.
      if (isLoaded) this.stop()
    }
    const observer = new ResizeObserver(attempt)
    // On a slow phone the answers of the tree alone can take longer than any fixed time,
    // so the clock only runs while nothing is loading.
    const patience = this.isStable
      .pipe(
        tap((isStable) => {
          isLoaded = isStable
          // A page can also come back shorter, as when a font arrived meanwhile: the browser
          // then goes as near as it can, which is the foot of the page.
          if (isStable) window.scrollTo(0, top)
        }),
        switchMap((isStable) => (isStable ? timer(PATIENCE_MS) : NEVER))
      )
      .subscribe(() => this.stop())
    const stop = () => {
      observer.disconnect()
      patience.unsubscribe()
      for (const touch of TOUCHES) window.removeEventListener(touch, stop)
    }
    this.stop = stop
    for (const touch of TOUCHES) window.addEventListener(touch, stop, { passive: true })
    observer.observe(window.document.body)
  }
}
