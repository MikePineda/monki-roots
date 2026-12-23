import { DOCUMENT, InjectionToken, inject } from '@angular/core'

/** Loads the page again, as the button of the browser does. Tests give their own. */
export const PAGE_RELOAD = new InjectionToken<() => void>('PAGE_RELOAD', {
  providedIn: 'root',
  factory: () => {
    const view = inject(DOCUMENT).defaultView
    return () => view?.location.reload()
  },
})
