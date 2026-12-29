import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core'
import { RtIconComponent } from '../icon/icon.component'

/**
 * `primary` is filled, one per screen; `quiet` is outlined; `step` is `quiet` for a row of
 * several; `text` is words in the accent with their icon first; `icon` is one labelled icon
 * without an edge (with one it is an `rt-round-button`).
 */
export type ButtonVariant = 'primary' | 'quiet' | 'step' | 'text' | 'icon'

const BASE =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border text-center ' +
  'transition-colors aria-busy:cursor-progress disabled:cursor-default disabled:text-ink-3'
/** A filled or an outlined button is as tall as a field, and says its words in bold. */
const TALL = 'type-body-strong min-h-(--control)'
/** Of a button that has an edge or a fill: without either it only loses its colour. */
const EDGE_DISABLED =
  'disabled:border-dashed disabled:border-hairline-strong disabled:bg-surface-2 '
const OUTLINED =
  EDGE_DISABLED +
  'border-hairline-strong bg-surface-0 text-accent not-disabled:hover:border-accent ' +
  'not-disabled:hover:bg-accent-soft not-disabled:hover:text-accent-hover ' +
  'not-disabled:active:text-accent-pressed'
const BARE =
  'border-transparent text-accent not-disabled:hover:text-accent-hover ' +
  'not-disabled:active:text-accent-pressed'

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    `${TALL} px-6 ${EDGE_DISABLED}` +
    'border-transparent bg-accent-fill text-on-accent not-disabled:hover:bg-accent-fill-hover ' +
    'not-disabled:active:bg-accent-fill-pressed',
  quiet: `${TALL} px-6 ${OUTLINED}`,
  step: `${TALL} px-4 ${OUTLINED}`,
  text: `type-label min-h-(--target) px-2 ${BARE}`,
  icon: `min-h-(--control) w-(--control) shrink-0 ${BARE}`,
}
/** A toggle that is on is a chosen pill: filled with ink, its words in the colour of paper. */
const SELECTED = `${TALL} border-ink-1 bg-ink-1 px-6 text-surface-0`
/** Off, it is outlined in ink: the fill is the cue, and red stays for what leads somewhere. */
const UNSELECTED =
  `${TALL} ${EDGE_DISABLED}border-hairline-strong bg-surface-1 px-6 text-ink-1 ` +
  'not-disabled:hover:bg-surface-2'

/**
 * The app's button, on a native `<button>` so semantics, keyboard and
 * `disabled` keep working: `<button rt-button type="button">Save</button>`.
 * On an `<a>` it is a link that weighs as much as a button.
 * With `pressed` set it is a toggle: announced as such, and filled with ink
 * when on.
 *
 * While `loading` it shows `loadingLabel`, says it is busy and ignores
 * presses. It is not `disabled` then, because that would drop the focus.
 */
@Component({
  selector: 'button[rt-button], a[rt-button]',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'classes()',
    '[attr.aria-pressed]': 'pressed()',
    '[attr.aria-busy]': 'loading() || null',
    '[attr.aria-disabled]': 'loading() || null',
  },
  template: `
    @if (loading() && variant() === 'icon') {
      <rt-icon name="hourglass" [label]="loadingLabel()" />
    } @else if (loading() && loadingLabel()) {
      <rt-icon name="hourglass" />
      {{ loadingLabel() }}
    } @else {
      <ng-content />
    }
  `,
})
export class RtButtonComponent {
  readonly variant = input<ButtonVariant>('quiet')
  readonly pressed = input<boolean>()
  readonly loading = input(false)
  /** What the button says while it works, such as "Saving…". */
  readonly loadingLabel = input<string>()

  protected readonly classes = computed(() => {
    const pressed = this.pressed()
    const look = pressed === undefined ? VARIANTS[this.variant()] : pressed ? SELECTED : UNSELECTED
    return `${BASE} ${look}`
  })

  constructor() {
    const button = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    // In the capture phase, so it runs before any (click) of the parent.
    const swallow = (event: Event) => {
      if (!this.loading()) return
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    button.addEventListener('click', swallow, { capture: true })
    inject(DestroyRef).onDestroy(() =>
      button.removeEventListener('click', swallow, { capture: true })
    )
  }
}
