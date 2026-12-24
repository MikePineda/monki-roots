import { DOCUMENT, Injectable, inject } from '@angular/core'

/** Says whether the step was its own; then nobody else hears of it. */
export type StageStepListener = (event: PopStateEvent) => boolean

/**
 * Hears of every step back and forward before the router does, which would take one out of
 * the whole screen for one to another page. Chrome calls the `popstate` listeners of a window
 * in the order in which they were added, whether they capture or not, so the app creates
 * this one before anything else (`app.config.ts`).
 */
@Injectable({ providedIn: 'root' })
export class StageSteps {
  private readonly listeners = new Set<StageStepListener>()

  constructor() {
    const hear = (event: PopStateEvent) => {
      if ([...this.listeners].some((listener) => listener(event))) event.stopImmediatePropagation()
    }
    inject(DOCUMENT).defaultView!.addEventListener('popstate', hear, { capture: true })
  }

  listen(listener: StageStepListener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }
}
