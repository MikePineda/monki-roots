import { DestroyRef, DOCUMENT, effect, inject, untracked } from '@angular/core'
import type { RtStageFrameComponent } from './stage-frame.component'

/** Around whoever was chosen: room for the largest mark a drawing puts there. */
const AROUND = 40

/** Pixels from the top of the window. */
export interface Foreground {
  /** Where whoever was chosen is drawn. */
  at: number
  /** Where the top line ends. */
  top: number
  /** Where the sheet about them starts, once it stands on the navigation. */
  foot: number
  /** How far the sheet is still from there: the page is not scrolled enough for it. */
  missing: number
}

/**
 * How far to scroll so that the sheet is whole and whoever it is about is in sight above it.
 * 0 when both already are: the page never moves without a reason.
 */
export function scrollToClear({ at, top, foot, missing }: Foreground): number {
  const isCovered = at < top + AROUND || at > foot - AROUND
  const wanted = isCovered ? at - (top + foot) / 2 : 0
  return missing > 0 ? Math.max(wanted, missing) : wanted
}

/**
 * In the page of a phone the sheet about whoever was chosen (`rt-person-peek`) covers half of
 * the drawing, and them with it when they are drawn low. This scrolls the page by what it
 * takes, each time that somebody else is `selected`. `at` is where they are in the window.
 */
export function keepClearOfThePeek(
  frame: RtStageFrameComponent | null,
  selected: () => number | null,
  at: () => number | null
): void {
  const view = inject(DOCUMENT).defaultView
  let next = 0
  effect(() => {
    const standing = frame?.isWhole() ? null : frame?.standing()
    // Not where they are: whoever moves the drawing by hand moves nothing else.
    if (!standing || selected() === null || view === null) return
    view.cancelAnimationFrame(next)
    // Once the sheet says who it is, and is as tall as that takes.
    next = view.requestAnimationFrame(() => {
      const { height, bottom } = standing.getBoundingClientRect()
      const chosen = untracked(at)
      // A desktop has them in the panel beside the drawing.
      if (height === 0 || chosen === null) return
      const root = view.document.documentElement
      const top = Number.parseFloat(root.style.getPropertyValue('--frame-top')) || 0
      const floor =
        view.innerHeight - (Number.parseFloat(view.getComputedStyle(standing).bottom) || 0)
      const by = scrollToClear({ at: chosen, top, foot: floor - height, missing: bottom - floor })
      if (Math.abs(by) < 1) return
      const isCalm = view.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
      view.scrollBy({ top: by, behavior: isCalm ? 'auto' : 'smooth' })
    })
  })
  inject(DestroyRef).onDestroy(() => view?.cancelAnimationFrame(next))
}
