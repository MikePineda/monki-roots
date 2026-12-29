import {
  DOCUMENT,
  Directive,
  ElementRef,
  afterRenderEffect,
  inject,
  input,
  output,
} from '@angular/core'
import { LastPress } from './last-press'

/** What can take the focus inside what covers the page. */
const FOCUSABLE =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), ' +
  'textarea:not([disabled]), [tabindex="0"]'

/**
 * Whether nobody in particular has the focus: the page, or something that `control` stands
 * in. Safari gives it to that when a button is pressed (`main`, in the frame of the app).
 */
const isAround = (active: Element | null, control: Element | null) =>
  active === null ||
  active === active.ownerDocument.body ||
  (active !== control && active.contains(control))

/**
 * What covers the page over the veil, an `rt-sheet` or an `rt-dialog`: the one place that
 * moves the focus and takes the page away from it.
 *
 * It is a native modal `<dialog>`, so the browser makes everything behind it inert and
 * hides it from assistive technology, and paints the veil (`::backdrop`). The focus goes
 * to the title that names the dialog, stays inside, and returns to what had it. Escape, the
 * back gesture and a press on the veil ask to close (`dismissed`); whoever owns `shown`
 * answers.
 */
@Directive({
  selector: 'dialog[rtModalCover]',
  host: {
    'tabindex': '-1',
    '(cancel)': 'dismiss($event)',
    '(close)': 'closedByItself()',
    '(pointerdown)': 'pressedOn = $event.target',
    '(click)': 'closeFromTheVeil($event)',
    '(keydown)': 'moveFocus($event)',
  },
})
export class RtModalCoverDirective {
  /** Whether it covers the page now. */
  readonly shown = input.required<boolean>()
  /** It covers the page until something is over: nobody can close it meanwhile. */
  readonly held = input(false)
  /** Somebody asked to close it. */
  readonly dismissed = output<void>()

  private readonly dialog = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement
  private readonly document = inject(DOCUMENT)
  private readonly lastPress = inject(LastPress)
  /** What had the focus when it opened or, where a press gives none, what was pressed. */
  private opener: Element | null = null
  /** Where the press that ends in a click began; `null` for a click without one. */
  protected pressedOn: EventTarget | null = null

  constructor() {
    // After the render, so the content is there when the focus looks for the title.
    afterRenderEffect(() => {
      const { dialog } = this
      if (this.shown() && !dialog.open) this.show()
      if (!this.shown() && dialog.open) this.hide()
    })
  }

  private show(): void {
    const active = this.document.activeElement
    const pressed = this.lastPress.control()
    this.opener = isAround(active, pressed) ? pressed : active
    this.cover()
  }

  private cover(): void {
    const { dialog, document } = this
    dialog.showModal()
    const title = dialog.getAttribute('aria-labelledby')
    // It opens at its top, also where its content has no height yet, as the card of the tour.
    if (title !== null) document.getElementById(title)?.focus({ preventScroll: true })
  }

  private ask(): void {
    if (!this.held()) this.dismissed.emit()
  }

  private hide(): void {
    const { dialog, document, opener } = this
    dialog.close()
    this.opener = null
    // A browser gives the focus back by itself. Where it did not, nobody has it now.
    const active = document.activeElement
    const isLost = isAround(active, opener) || dialog.contains(active)
    if (isLost && opener instanceof HTMLElement && opener.isConnected) opener.focus()
  }

  /** Escape, or the back gesture. `shown` closes the dialog, so both always agree. */
  protected dismiss(event: Event): void {
    event.preventDefault()
    this.ask()
  }

  /**
   * The event of a closing that `shown` asked for comes later, and may find it open again. A
   * browser may also close it without asking, as for the back gesture twice in a row: one that
   * is held comes back.
   */
  protected closedByItself(): void {
    if (!this.shown() || this.dialog.open) return
    if (this.held()) this.cover()
    else this.dismissed.emit()
  }

  /**
   * The dialog has no padding of its own: a click that hits it directly is on the veil.
   * One that began inside, as when a text is selected, is not a press on the veil.
   */
  protected closeFromTheVeil(event: Event): void {
    const began = this.pressedOn
    this.pressedOn = null
    if (event.target === this.dialog && (began === null || began === this.dialog)) {
      this.ask()
    }
  }

  /**
   * Moves the focus itself: alone, Tab would leave through the browser's own controls, and
   * Safari would skip every button. Option and Tab, its key for buttons, is kept in as well.
   */
  protected moveFocus(event: KeyboardEvent): void {
    // Without this a browser closes it at the second Escape in a row, whatever `cancel` says.
    if (event.key === 'Escape' && this.held()) event.preventDefault()
    if (event.key !== 'Tab' || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    const step = event.shiftKey ? -1 : 1
    const focusable = [...this.dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      // Not in jsdom, where everything counts as shown.
      (element) => element.checkVisibility?.() ?? true
    )
    const at = focusable.indexOf(event.target as HTMLElement)
    // From the title, forwards goes to the first and backwards to the last.
    const next = at === -1 && step === -1 ? -1 : at + step
    focusable.at(next % focusable.length)?.focus()
  }
}
