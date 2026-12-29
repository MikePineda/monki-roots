import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import type { BranchRef, BranchSlot } from '../branch/branch'
import { RtBranchMarkerComponent } from '../branch/branch-marker.component'

const TINTS: Record<BranchSlot, string> = {
  1: 'bg-branch-1-soft',
  2: 'bg-branch-2-soft',
  3: 'bg-branch-3-soft',
  4: 'bg-branch-4-soft',
}

/**
 * What somebody is to you, as a sentence in a pill: "Es tu abuela paterna". On the tint of
 * their branch with its marker, which is what tells the branch; on the warm wash without a
 * marker for somebody with no single branch, such as an uncle or a partner. Not a control.
 */
@Component({
  selector: 'rt-relation-pill',
  imports: [RtBranchMarkerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
  template: `
    @if (branch(); as branch) {
      <rt-branch-marker [slot]="branch.slot" [label]="branch.name" />
    }
    <span class="min-w-0 wrap-anywhere">{{ text() }}</span>
  `,
})
export class RtRelationPillComponent {
  readonly text = input.required<string>()
  readonly branch = input<BranchRef>()

  protected readonly classes = computed(() => {
    const branch = this.branch()
    return (
      'type-relation inline-flex max-w-full items-center gap-2 self-start rounded-full px-3 py-1 ' +
      `text-ink-1 ${branch ? TINTS[branch.slot] : 'bg-warm-soft'}`
    )
  })
}
