import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  input,
  model,
  viewChild,
} from '@angular/core'
import { RtIconComponent } from '../icon/icon.component'

let created = 0

/** What can take the focus inside a sheet. */
const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), [tabindex="0"]'

/**
 * A modal sheet that rises over the page and leaves the bottom navigation in
 * sight. It is a native `<dialog>`: the page behind cannot be reached, and
 * the focus goes back to where it was. There is no scrim: the page behind
 * drops to 40% (`<rt-page [dimmed]="open()">`).
 */
@Component({
  selector: 'rt-sheet',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      tabindex="-1"
      class="fixed inset-x-0 top-auto bottom-[calc(var(--nav)+env(safe-area-inset-bottom))] mx-auto my-0 max-h-[75dvh] w-full max-w-(--container-max) overflow-y-auto overscroll-contain border-t-3 border-ink-1 bg-surface-1 text-ink-1 backdrop:bg-transparent"
      [attr.aria-labelledby]="headingId"
      (cancel)="dismiss($event)"
      (close)="open.set(false)"
      (click)="closeFromOutside($event)"
      (keydown.tab)="moveFocus($event, 1)"
      (keydown.shift.tab)="moveFocus($event, -1)"
    >
      @if (open()) {
        <div class="px-4 pt-2 pb-4">
          <div class="mb-3 flex items-center justify-between gap-3">
            <h2 class="type-title min-w-0 wrap-anywhere" [id]="headingId">{{ heading() }}</h2>
            <button
              type="button"
              class="type-body-strong inline-flex min-h-(--target) shrink-0 cursor-pointer items-center gap-2 text-accent transition-colors hover:text-accent-hover active:text-accent-pressed"
              (click)="open.set(false)"
            >
              <rt-icon name="x" />
              {{ closeLabel() }}
            </button>
          </div>
          <ng-content />
        </div>
      }
    </dialog>
  `,
})
export class RtSheetComponent {
  readonly heading = input.required<string>()
  readonly closeLabel = input.required<string>()
  readonly open = model(false)

  protected readonly headingId = `rt-sheet-${++created}`
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog')

  constructor() {
    // After the render, so the content is there when the dialog looks for what to focus.
    afterRenderEffect(() => {
      const dialog = this.dialog().nativeElement
      if (this.open() && !dialog.open) dialog.showModal()
      if (!this.open() && dialog.open) dialog.close()
    })
  }

  /** Escape, or the back gesture. `open` closes the dialog, so both always agree. */
  protected dismiss(event: Event): void {
    event.preventDefault()
    this.open.set(false)
  }

  /** The dialog has no padding of its own: a press that hits it directly is on the backdrop. */
  protected closeFromOutside(event: Event): void {
    if (event.target === this.dialog().nativeElement) this.open.set(false)
  }

  /**
   * Moves the focus itself: alone, Tab would leave through the browser's own
   * controls, and Safari would skip every button.
   */
  protected moveFocus(event: Event, step: 1 | -1): void {
    event.preventDefault()
    const focusable = [...this.dialog().nativeElement.querySelectorAll<HTMLElement>(FOCUSABLE)]
    const at = focusable.indexOf(event.target as HTMLElement)
    // From the dialog itself, forwards goes to the first and backwards to the last.
    const next = at === -1 && step === -1 ? -1 : at + step
    focusable.at(next % focusable.length)?.focus()
  }
}
