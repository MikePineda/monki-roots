import { DestroyRef, inject, signal, type Signal } from '@angular/core'

/** Whether the device asks for less motion, also when that changes on an open page. */
export function prefersReducedMotion(): Signal<boolean> {
  const query = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  const isReduced = signal(query?.matches ?? false)
  const follow = (event: MediaQueryListEvent) => isReduced.set(event.matches)
  query?.addEventListener('change', follow)
  inject(DestroyRef).onDestroy(() => query?.removeEventListener('change', follow))
  return isReduced.asReadonly()
}
