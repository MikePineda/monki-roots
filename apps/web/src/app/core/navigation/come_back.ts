import { DOCUMENT, DestroyRef, inject } from '@angular/core'

/** Runs each time somebody comes back to the app: its tab is in sight again. */
export function onComeBack(run: () => void): void {
  const document = inject(DOCUMENT)
  const listen = () => {
    if (document.visibilityState === 'visible') run()
  }
  document.addEventListener('visibilitychange', listen)
  inject(DestroyRef).onDestroy(() => document.removeEventListener('visibilitychange', listen))
}
