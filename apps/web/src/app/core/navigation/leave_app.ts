import { DOCUMENT, InjectionToken, inject } from '@angular/core'

/** Sends the browser to another site. Tests give their own. */
export const LEAVE_APP = new InjectionToken<(url: string) => void>('LEAVE_APP', {
  providedIn: 'root',
  factory: () => {
    const view = inject(DOCUMENT).defaultView
    return (url) => view?.location.assign(url)
  },
})
