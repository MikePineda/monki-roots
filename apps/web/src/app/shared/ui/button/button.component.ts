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

/** `primary` is filled, one per screen; `step` is `quiet` for a row of several; `icon` is a square for one labelled icon. */
export type ButtonVariant = 'primary' | 'quiet' | 'step' | 'text' | 'icon'

const BASE =
  'type-body-strong inline-flex min-h-(--control) cursor-pointer items-center justify-center gap-2 ' +
  'rounded-sm border text-center transition-colors aria-busy:cursor-progress ' +
  'disabled:cursor-default disabled:text-ink-3'
/** Of a button that has an edge or a fill: without either it only loses its colour. */
const EDGE_DISABLED =
  'disabled:border-dashed disabled:border-hairline-strong disabled:bg-surface-2 '
const OUTLINED =
  EDGE_DISABLED +
  'border-hairline-strong text-accent enabled:hover:border-accent enabled:hover:bg-accent-soft ' +
  'enabled:hover:text-accent-hover enabled:active:text-accent-pressed'
const BARE =
  'border-transparent text-accent enabled:hover:text-accent-hover enabled:active:text-accent-pressed'

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    EDGE_DISABLED +
    'border-transparent bg-accent-fill px-6 text-on-accent enabled:hover:bg-accent-fill-hover ' +
    'enabled:active:bg-accent-fill-pressed',
  quiet: `px-6 ${OUTLINED}`,
  step: `px-2 ${OUTLINED}`,
  text: `px-2 ${BARE}`,
  icon: `w-(--control) shrink-0 ${BARE}`,
}
const SELECTED = 'line-selected border-accent bg-accent-soft px-6 text-ink-1'

/**
 * The app's button, on a native `<button>` so semantics, keyboard and
 * `disabled` keep working: `<button rt-button type="button">Save</button>`.
 * On an `<a>` it is a link that weighs as much as a button.
 * With `pressed` set it is a toggle: announced as such, washed and
 * underlined when on.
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

  protected readonly classes = computed(
    () => `${BASE} ${this.pressed() ? SELECTED : VARIANTS[this.variant()]}`
  )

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
