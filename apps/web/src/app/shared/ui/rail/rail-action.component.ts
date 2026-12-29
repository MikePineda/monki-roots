import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import type { IconName } from '../icon/icon-names'
import { RtIconComponent } from '../icon/icon.component'

/**
 * What the foot of the rail does, over its quiet line: `<button rt-rail-action>`. An icon
 * and its words, and where the rail is narrow the icon over them.
 */
@Component({
  selector: 'button[rt-rail-action]',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'type-label ring-inside flex min-h-(--target) w-full min-w-0 cursor-pointer items-center gap-2 ' +
      'rounded-md text-left text-accent transition-colors hover:text-accent-hover ' +
      'active:text-accent-pressed max-wide:flex-col max-wide:justify-center max-wide:gap-1 ' +
      'max-wide:py-2 max-wide:text-center',
  },
  template: `
    <rt-icon [name]="icon()" />
    <span class="max-w-full wrap-break-word"><ng-content /></span>
  `,
})
export class RtRailActionComponent {
  readonly icon = input.required<IconName>()
}
