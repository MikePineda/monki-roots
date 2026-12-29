import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import type { IconName } from '../icon/icon-names'
import { RtIconComponent } from '../icon/icon.component'

/** `large` stands beside the largest number of a screen. */
export type RoundButtonSize = 'normal' | 'large'

const SIZES: Record<RoundButtonSize, string> = { normal: 'size-12', large: 'size-13' }

/**
 * A circle with one icon and a name for whoever cannot see it:
 * `<button rt-round-button type="button" icon="plus" label="Acercar">`. For the controls of a
 * drawing on a phone and the two ends of a stepper. Anything else has words: `rt-button`.
 */
@Component({
  selector: 'button[rt-round-button], a[rt-round-button]',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
  template: `<rt-icon [name]="icon()" [label]="label()" />`,
})
export class RtRoundButtonComponent {
  readonly icon = input.required<IconName>()
  /** What pressing it does. */
  readonly label = input.required<string>()
  readonly size = input<RoundButtonSize>('normal')

  protected readonly classes = computed(
    () =>
      'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full border ' +
      'border-hairline-strong bg-surface-0 text-accent transition-colors ' +
      'not-disabled:hover:border-accent not-disabled:hover:bg-accent-soft not-disabled:hover:text-accent-hover ' +
      // Off, it keeps its edge and loses its colour: a dashed circle is somebody who is
      // not in the tree.
      `not-disabled:active:text-accent-pressed disabled:cursor-default disabled:text-ink-3 ${SIZES[this.size()]}`
  )
}
