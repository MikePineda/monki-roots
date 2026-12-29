import { Directive, ElementRef, inject } from '@angular/core'
import { RtPopoverComponent } from './popover.component'

/**
 * The button that opens an `rt-popover` and closes it again:
 * `<button rt-button rtPopoverTrigger type="button">`. It says whether the popover is open
 * and which one it is, and it is where the focus returns.
 */
@Directive({
  selector: '[rtPopoverTrigger]',
  host: {
    '[attr.aria-expanded]': 'popover.open()',
    '[attr.aria-controls]': 'popover.open() ? popover.panelId : null',
    '(click)': 'toggle()',
  },
})
export class RtPopoverTriggerDirective {
  protected readonly popover = inject(RtPopoverComponent)
  private readonly button = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement

  constructor() {
    this.popover.hangUnder(this.button)
  }

  protected toggle(): void {
    // Safari does not focus a button that is pressed, and Tab has to start from here.
    this.button.focus()
    this.popover.open.update((isOpen) => !isOpen)
  }
}
