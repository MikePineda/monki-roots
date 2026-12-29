import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import type { IconName } from './icon-names'
import { RtIconComponent } from './icon.component'

/**
 * An icon in a 44px circle of the warm wash: what a destination, an answer or an empty state
 * is about. Always decorative, because its words stand beside it.
 */
@Component({
  selector: 'rt-icon-circle',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex size-11 shrink-0 items-center justify-center rounded-full bg-warm-soft text-ink-1',
  },
  template: `<rt-icon [name]="name()" />`,
})
export class RtIconCircleComponent {
  readonly name = input.required<IconName>()
}
