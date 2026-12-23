import { ElementRef, afterRenderEffect, inject } from '@angular/core'

/** Moves the focus to the first link of a component, once, as soon as it is wanted and there. */
export function focusFirstLinkWhen(isReady: () => boolean): void {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  let isDone = false
  afterRenderEffect(() => {
    if (isDone || !isReady()) return
    isDone = true
    host.querySelector('a')?.focus()
  })
}
