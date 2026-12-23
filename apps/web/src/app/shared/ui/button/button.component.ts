import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'

export type ButtonVariant = 'primary' | 'secondary'

const BASE =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border px-3 ' +
  'font-medium disabled:cursor-not-allowed disabled:opacity-60'
const FILLED = 'border-accent bg-accent text-accent-ink'
const QUIET = 'border-line-strong bg-surface-1 text-ink-1'

/**
 * The app's button, on a native `<button>` so semantics, keyboard and
 * `disabled` keep working: `<button rt-button type="button">Save</button>`.
 * With `pressed` set it is a toggle: announced as such, filled when on.
 */
@Component({
  selector: 'button[rt-button]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'classes()',
    '[attr.aria-pressed]': 'pressed()',
  },
  template: `<ng-content />`,
})
export class RtButtonComponent {
  readonly variant = input<ButtonVariant>('secondary')
  readonly pressed = input<boolean>()

  protected readonly classes = computed(
    () => `${BASE} ${this.variant() === 'primary' || this.pressed() ? FILLED : QUIET}`
  )
}
