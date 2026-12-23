import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import type { BranchSlot } from '../branch/branch'
import { RtBranchMarkerComponent } from '../branch/branch-marker.component'
import { RtIconComponent } from '../icon/icon.component'

/**
 * A row that opens what comes right after it:
 * `<button rt-disclosure type="button" [expanded]="open()">`.
 */
@Component({
  selector: 'button[rt-disclosure]',
  imports: [RtBranchMarkerComponent, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'class':
      'ring-inside flex min-h-(--row) w-full cursor-pointer items-center gap-3 py-2 text-left text-ink-1 transition-colors hover:bg-surface-2',
    '[attr.aria-expanded]': 'expanded()',
  },
  template: `
    @if (branch(); as slot) {
      <rt-branch-marker [slot]="slot" />
    }
    <span class="min-w-0 flex-1 wrap-anywhere">
      <span class="type-body-strong block">{{ heading() }}</span>
      @if (detail()) {
        <span class="type-year block text-ink-2">{{ detail() }}</span>
      }
    </span>
    <rt-icon class="text-accent" [name]="expanded() ? 'chevron-up' : 'chevron-down'" />
  `,
})
export class RtDisclosureComponent {
  readonly heading = input.required<string>()
  readonly detail = input<string>()
  /** Its name belongs in the heading. */
  readonly branch = input<BranchSlot | null>(null)
  readonly expanded = input.required<boolean>()
}
