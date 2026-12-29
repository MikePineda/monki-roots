import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  model,
} from '@angular/core'

/** `menu` is 400px, for a few settings and rows; `results` is 560px, for the answers of a search. */
export type PopoverSize = 'menu' | 'results'
/** The side of its trigger that it hangs from. */
export type PopoverAlign = 'start' | 'end'

const SIZES: Record<PopoverSize, string> = {
  menu: 'desktop:w-100',
  // Answers come and go while the page stays: what does not fit the window scrolls inside.
  results:
    'desktop:w-(--column-max) desktop:max-h-[calc(100dvh-var(--frame-top,0px)-var(--space-4))] desktop:overflow-y-auto',
}
const ALIGNS: Record<PopoverAlign, string> = { start: 'desktop:left-0', end: 'desktop:right-0' }

/**
 * The paper and the edge of what covers the page, without a veil. From a desktop on
 * (the `desktop` breakpoint, 1024px) it hangs under its trigger, over the page; below that it stands
 * in the page under its trigger, where nothing can reach past the edge of a phone.
 */
const PANEL =
  'rounded-lg border border-hairline-strong bg-surface-0 p-4 text-left text-ink-1 transition-opacity ' +
  'duration-(--motion-base) starting:opacity-0 max-desktop:mt-2 max-desktop:w-full desktop:absolute ' +
  'desktop:z-20 ' +
  'desktop:top-[calc(100%+var(--space-2))] desktop:max-w-[calc(100vw-var(--space-8))]'

let created = 0

/**
 * Something small that opens under what was pressed, on a desktop: a few options, the
 * answers of a search. There is no veil and nothing is inert: the page stays readable and
 * within reach beside it.
 *
 * ```html
 * <rt-popover [label]="…" [(open)]="open">
 *   <button rt-button rtPopoverTrigger type="button">Más opciones</button>
 *   …
 * </rt-popover>
 * ```
 *
 * The trigger opens and closes it and keeps the focus; Tab goes from it into the popover.
 * Escape closes it, and so do a press outside and the focus going elsewhere. What it holds
 * can have the focus as a whole, which a press inside gives it where the thing pressed
 * takes none (a text, and any button in Safari): the keyboard goes on from there. Under
 * something that is no button, such as a search field (`rtPopoverAnchor`, with `wide`), the
 * page says when it is `open`.
 */
@Component({
  selector: 'rt-popover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'place()', '(focusout)': 'leftFor($event)' },
  template: `
    <ng-content select="[rtPopoverTrigger], [rtPopoverAnchor]" />
    @if (open()) {
      <div role="group" tabindex="-1" [id]="panelId" [attr.aria-label]="label()" [class]="panel()">
        <ng-content />
      </div>
    }
  `,
})
export class RtPopoverComponent {
  /** What it holds, for whoever cannot see that it opened. */
  readonly label = input.required<string>()
  readonly size = input<PopoverSize>('menu')
  readonly align = input<PopoverAlign>('start')
  /** Under something that takes the whole row, such as a field. */
  readonly wide = input(false)
  readonly open = model(false)

  readonly panelId = `rt-popover-${++created}`
  protected readonly place = computed(
    () => `relative block ${this.wide() ? '' : 'desktop:inline-block'}`
  )
  protected readonly panel = computed(
    () => `${PANEL} ${SIZES[this.size()]} ${ALIGNS[this.align()]}`
  )

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly document = inject(DOCUMENT)
  /** The button that opens it, when it has one. */
  private trigger: HTMLElement | null = null

  constructor() {
    const { document, host } = this
    // Only while it is open: a closed popover hears nothing of the page.
    effect((onCleanup) => {
      if (!this.open()) return
      const onKey = (event: KeyboardEvent) => {
        if (event.key === 'Escape') this.closeByKey()
      }
      const onPress = (event: Event) => {
        if (!host.contains(event.target as Node)) this.open.set(false)
      }
      document.addEventListener('keydown', onKey)
      document.addEventListener('pointerdown', onPress, { capture: true })
      onCleanup(() => {
        document.removeEventListener('keydown', onKey)
        document.removeEventListener('pointerdown', onPress, { capture: true })
      })
    })
  }

  /** For `rtPopoverTrigger`. */
  hangUnder(trigger: HTMLElement): void {
    this.trigger = trigger
  }

  /** What had the focus inside goes away with the popover: its trigger takes it. */
  private closeByKey(): void {
    const panel = this.document.getElementById(this.panelId)
    const hadFocus = panel?.contains(this.document.activeElement) ?? false
    this.open.set(false)
    if (hadFocus) this.trigger?.focus()
  }

  /**
   * Tab past its end, or back past its trigger. Focus that goes nowhere is another window,
   * and focus that goes to something around the popover is a press in it: Safari gives a
   * pressed button none, and the nearest thing around it that can have the focus takes it,
   * before the click. A popover that closed then would be gone when the click arrives.
   */
  protected leftFor(event: FocusEvent): void {
    const { host } = this
    const next = event.relatedTarget
    if (!this.open() || !(next instanceof Node)) return
    if (!host.contains(next) && !next.contains(host)) this.open.set(false)
  }
}
