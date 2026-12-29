import { DOCUMENT, Injectable, inject } from '@angular/core'

/** What a press can open something from. */
const CONTROL = 'button, a[href], [tabindex]'

/**
 * The control that was pressed last. Safari does not give the focus to a button that is
 * pressed, so what such a button opens would not know where to send the focus back.
 */
@Injectable({ providedIn: 'root' })
export class LastPress {
  private pressed: HTMLElement | null = null

  constructor() {
    const listen = { capture: true, passive: true }
    inject(DOCUMENT).addEventListener('pointerdown', (event) => this.keep(event.target), listen)
  }

  /** `null` when nothing was pressed, or when it is no longer in the page. */
  control(): HTMLElement | null {
    return this.pressed?.isConnected ? this.pressed : null
  }

  private keep(target: EventTarget | null): void {
    this.pressed = target instanceof Element ? target.closest<HTMLElement>(CONTROL) : null
  }
}
