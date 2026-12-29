import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import type { IconName } from '../icon/icon-names'
import { RtIconComponent } from '../icon/icon.component'

/** `wash` is the calm note of a screen; `plain` is a remark beside the content of a card. */
export type NoteTone = 'wash' | 'plain'

const TONES: Record<NoteTone, string> = {
  wash: 'rounded-md bg-warm-soft px-4 py-3.5 text-ink-1',
  plain: 'text-ink-2',
}

/**
 * Something the tree does not know or does not do, said once: an icon and one or two
 * sentences on the warm wash. It is not an error and never takes the accent. One per screen;
 * a second remark inside a card is `plain`. For errors use the field or an empty state.
 */
@Component({
  selector: 'rt-note',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
  template: `
    <rt-icon [name]="icon()" />
    <span class="min-w-0 pt-px wrap-anywhere">{{ text() }}</span>
  `,
})
export class RtNoteComponent {
  /** `key-round` when it is about the phrase of the family. */
  readonly icon = input<IconName>('info')
  readonly text = input.required<string>()
  readonly tone = input<NoteTone>('wash')

  protected readonly classes = computed(
    () => `type-label flex items-start gap-3 font-medium ${TONES[this.tone()]}`
  )
}
