import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import type { IconName } from '../icon/icon-names'
import { RtIconComponent } from '../icon/icon.component'

/** `count` is how many are waiting, filled; `new` is one that nobody opened; `past` is the rest. */
export type StatePillTone = 'count' | 'new' | 'past'

const TONES: Record<StatePillTone, string> = {
  count: 'bg-accent-fill font-bold text-on-accent',
  new: 'bg-accent-soft font-bold text-accent',
  past: 'bg-surface-2 text-ink-2',
}

/**
 * How something stands, in a word or two: "3 nuevos", "Nuevo", "Resuelto". The words say it
 * and the colour only helps. Not a control. A number alone says what it counts with `label`.
 */
@Component({
  selector: 'rt-state-pill',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
  template: `
    @if (icon(); as icon) {
      <rt-icon [name]="icon" />
    }
    @if (label(); as label) {
      <span aria-hidden="true">{{ text() }}</span>
      <span class="sr-only">{{ label }}</span>
    } @else {
      <span class="min-w-0 wrap-break-word">{{ text() }}</span>
    }
  `,
})
export class RtStatePillComponent {
  readonly text = input.required<string>()
  readonly tone = input<StatePillTone>('new')
  readonly icon = input<IconName>()
  /** What is read aloud in place of the text. */
  readonly label = input<string>()

  protected readonly classes = computed(
    () =>
      'type-caption relative inline-flex min-h-6 min-w-6 max-w-full shrink-0 items-center ' +
      `justify-center gap-1 rounded-full px-2 py-0.5 ${TONES[this.tone()]}`
  )
}
