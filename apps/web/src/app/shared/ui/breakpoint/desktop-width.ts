import { DOCUMENT, DestroyRef, inject, signal, type Signal } from '@angular/core'

/** The token of `tokens.css` that says from which width the layout is a desktop's. */
const DESKTOP_FROM = '--breakpoint-desktop'
/** And this one from which width it has the wide rail. */
const WIDE_FROM = '--breakpoint-wide'

/**
 * Whether the window is as wide as a desktop, also when that changes. For what stands at
 * another place of the page there: it is drawn once, where it is seen, so that reading and
 * tab order stay the order of the eye. What only comes or goes is hidden with the
 * `desktop:` variant instead. Without the token, or a window that answers, it is a phone.
 */
export function isDesktopWide(): Signal<boolean> {
  return isAsWideAs(DESKTOP_FROM)
}

/** The same, for the desktop with its wide rail: what has to be said in fewer words before it. */
export function hasWideRail(): Signal<boolean> {
  return isAsWideAs(WIDE_FROM)
}

function isAsWideAs(token: string): Signal<boolean> {
  const page = inject(DOCUMENT)
  const view = page.defaultView
  const from = view?.getComputedStyle(page.documentElement).getPropertyValue(token).trim()
  const query = from ? view?.matchMedia?.(`(min-width: ${from})`) : undefined
  const isWide = signal(query?.matches ?? false)
  const follow = (event: MediaQueryListEvent) => isWide.set(event.matches)
  query?.addEventListener('change', follow)
  inject(DestroyRef).onDestroy(() => query?.removeEventListener('change', follow))
  return isWide.asReadonly()
}
