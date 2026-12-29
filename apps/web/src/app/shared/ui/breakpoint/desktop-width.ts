import { DOCUMENT, DestroyRef, inject, signal, type Signal } from '@angular/core'

/** The token of `tokens.css` that says from which width the layout is a desktop's. */
const DESKTOP_FROM = '--breakpoint-desktop'

/**
 * Whether the window is as wide as a desktop, also when that changes. For what stands at
 * another place of the page there: it is drawn once, where it is seen, so that reading and
 * tab order stay the order of the eye. What only comes or goes is hidden with the
 * `desktop:` variant instead. Without the token, or a window that answers, it is a phone.
 */
export function isDesktopWide(): Signal<boolean> {
  const page = inject(DOCUMENT)
  const view = page.defaultView
  const from = view?.getComputedStyle(page.documentElement).getPropertyValue(DESKTOP_FROM).trim()
  const query = from ? view?.matchMedia?.(`(min-width: ${from})`) : undefined
  const isWide = signal(query?.matches ?? false)
  const follow = (event: MediaQueryListEvent) => isWide.set(event.matches)
  query?.addEventListener('change', follow)
  inject(DestroyRef).onDestroy(() => query?.removeEventListener('change', follow))
  return isWide.asReadonly()
}
