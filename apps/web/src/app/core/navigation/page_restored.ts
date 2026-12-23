import { DOCUMENT, InjectionToken, inject } from '@angular/core'

/**
 * Calls back when the browser shows a page again as it was left, from its
 * back/forward cache: no code ran meanwhile. Gives what stops listening.
 */
export const ON_PAGE_RESTORED = new InjectionToken<(restored: () => void) => () => void>(
  'ON_PAGE_RESTORED',
  {
    providedIn: 'root',
    factory: () => {
      const view = inject(DOCUMENT).defaultView
      return (restored) => {
        const listener = ({ persisted }: PageTransitionEvent) => {
          if (persisted) restored()
        }
        view?.addEventListener('pageshow', listener)
        return () => view?.removeEventListener('pageshow', listener)
      }
    },
  }
)
