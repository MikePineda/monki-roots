import { DestroyRef, Injector, afterNextRender, inject } from '@angular/core'

/**
 * Gives the focus to what `place` finds, once what was changed before is drawn. For the end
 * of something that a dialog asked: until the dialog is drawn closed, all behind it is inert
 * and `focus()` does nothing there. An answer of the server can come before that drawing.
 */
export function focusOnceDrawn(place: () => HTMLElement | undefined): () => void {
  const injector = inject(Injector)
  const destroyed = inject(DestroyRef)
  return () => {
    if (!destroyed.destroyed) afterNextRender(() => place()?.focus(), { injector })
  }
}
