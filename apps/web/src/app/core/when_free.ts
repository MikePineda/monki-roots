import { effect, signal, type Signal } from '@angular/core'

/**
 * The value of `source`, taken again only while nothing is in progress. A
 * slider changes faster than anybody can answer: whoever works on this value
 * gets one at a time, then the latest, and never the ones in between.
 */
export function whenFree<T>(source: Signal<T>, isBusy: () => boolean): Signal<T> {
  const taken = signal(source())
  effect(() => {
    const latest = source()
    if (!isBusy()) taken.set(latest)
  })
  return taken.asReadonly()
}
