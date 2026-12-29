import { afterRenderEffect, untracked, type ElementRef, type Signal } from '@angular/core'

/**
 * A field whose answers stand under it goes to the top of the window with the first ones:
 * the keyboard of a phone takes the lower half, and they would be behind it. Once for each
 * time somebody begins to type, so that nobody who scrolls is moved again. Answers that
 * stand beside the field, as on a desktop, are in sight already.
 */
export function answersInSight(
  field: Signal<ElementRef<HTMLElement>>,
  answers: Signal<ElementRef<HTMLElement>>,
  hasAnswers: () => boolean
): void {
  let isInSight = false
  afterRenderEffect(() => {
    const has = hasAnswers()
    const element = untracked(field).nativeElement
    const isBeside = () => leftOf(untracked(answers).nativeElement) > leftOf(element)
    if (has && !isInSight && element.contains(document.activeElement) && !isBeside()) {
      element.scrollIntoView({ block: 'start' })
    }
    isInSight = has
  })
}

const leftOf = (element: HTMLElement): number => element.getBoundingClientRect().left
