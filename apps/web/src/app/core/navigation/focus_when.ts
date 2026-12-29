import { ElementRef, afterRenderEffect, inject } from '@angular/core'

/**
 * Moves the focus to a link of a component, once, as soon as it is wanted and there: the
 * first one, or the one that was not there before (`at`, from 0).
 */
export function focusFirstLinkWhen(isReady: () => boolean, at: () => number = () => 0): void {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  let isDone = false
  afterRenderEffect(() => {
    if (isDone || !isReady()) return
    isDone = true
    host.querySelectorAll('a')[at()]?.focus()
  })
}
