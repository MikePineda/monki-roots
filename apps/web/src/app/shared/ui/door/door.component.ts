import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import { RtIconCircleComponent } from '../icon/icon-circle.component'
import type { IconName } from '../icon/icon-names'
import { RtIconComponent } from '../icon/icon.component'

/**
 * A destination on the first page, as a card that is pressed whole: its icon, its name in the
 * serif over the question it answers, and how much there is behind it. In an `rt-doors`.
 * The value stands at the right, and under the name where that would break a word of
 * them, or a name of two short words.
 */
@Component({
  selector: 'a[rt-door]',
  imports: [RtIconCircleComponent, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'flex min-h-19 w-full items-center gap-3 rounded-md bg-surface-1 px-4 py-3 text-left ' +
      'text-ink-1 transition-colors hover:bg-surface-2 active:bg-surface-2',
  },
  template: `
    <rt-icon-circle [name]="icon()" />
    <span class="flex min-w-0 flex-1 flex-wrap items-center gap-x-3">
      <span class="min-w-[min(100%,5.75rem)] flex-1 basis-[min-content] wrap-break-word">
        <span class="type-name block" data-part="name">{{ name() }}</span>
        <span class="type-caption block text-ink-2" data-part="question">{{ question() }}</span>
      </span>
      @if (value(); as value) {
        <span class="type-label wrap-anywhere" data-part="value">{{ value }}</span>
      }
    </span>
    <rt-icon class="text-accent" name="chevron-right" />
  `,
})
export class RtDoorComponent {
  readonly icon = input.required<IconName>()
  /** The destination, a noun. */
  readonly name = input.required<string>()
  readonly question = input.required<string>()
  /** "384 personas". Nothing where the tree has nothing to count: a door never says zero. */
  readonly value = input<string | null>()
}
