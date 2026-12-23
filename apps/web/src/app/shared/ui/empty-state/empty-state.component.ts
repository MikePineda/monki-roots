import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import type { IconName } from '../icon/icon-names'
import { RtIconComponent } from '../icon/icon.component'

/** Says plainly what is missing; the content is the one way on. */
@Component({
  selector: 'rt-empty-state',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'flex flex-col items-start gap-2 border-t border-b border-t-ink-1 border-b-hairline py-6',
  },
  template: `
    <rt-icon [name]="icon()" />
    <div class="type-title text-balance wrap-anywhere" role="heading" [attr.aria-level]="level()">
      {{ heading() }}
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
