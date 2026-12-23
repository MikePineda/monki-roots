import { InjectionToken } from '@angular/core'

/** What time it is. Tests give their own. */
export const CLOCK = new InjectionToken<() => Date>('CLOCK', {
  providedIn: 'root',
  factory: () => () => new Date(),
})
