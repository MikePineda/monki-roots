import { DOCUMENT, InjectionToken, inject } from '@angular/core'

/** Runs a piece of work while no other tab of this browser runs one of the same name. */
export type TabTurns = <T>(name: string, work: () => Promise<T>) => Promise<T>

/**
 * One tab at a time, for what several tabs would otherwise do twice at the same moment.
 * A browser without the means to wait for another tab runs the work at once.
 */
export const TAB_TURNS = new InjectionToken<TabTurns>('TAB_TURNS', {
  providedIn: 'root',
  factory: () => {
    const locks = inject(DOCUMENT).defaultView?.navigator.locks
    return <T>(name: string, work: () => Promise<T>) =>
      locks === undefined ? work() : (locks.request(name, work) as Promise<T>)
  },
})
