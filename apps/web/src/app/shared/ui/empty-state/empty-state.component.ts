import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import type { IconName } from '../icon/icon-names'
import { RtIconCircleComponent } from '../icon/icon-circle.component'

/**
 * Says plainly what is missing, in a card of its own; the content is the one way on. It is
 * calm: no warning colour and no apology.
 */
@Component({
  selector: 'rt-empty-state',
  imports: [RtIconCircleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col items-start gap-2 rounded-md bg-surface-1 p-4 text-ink-1',
  },
  template: `
    <rt-icon-circle [name]="icon()" />
    <div class="@container self-stretch">
      <div
        class="type-title text-balance wrap-anywhere @max-words:[--type-title:var(--type-name)]"
        role="heading"
        [attr.aria-level]="level()"
      >
        {{ heading() }}
      </div>
    </div>
    <p class="type-body mb-2 wrap-anywhere text-ink-2">{{ text() }}</p>
    <ng-content />
  `,
})
export class RtEmptyStateComponent {
  readonly heading = input.required<string>()
  readonly text = input.required<string>()
  readonly icon = input<IconName>('scroll-text')
  /** Heading level, so it fits the outline of its page. */
  readonly level = input(2)
}
