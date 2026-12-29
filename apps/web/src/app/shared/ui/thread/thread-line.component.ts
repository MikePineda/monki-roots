import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import type { BranchSlot } from '../branch/branch'
import { BRANCH_FILLS } from '../branch/branch-fill'

/** Where the line is in this stretch: it begins or ends at the node of the first and the last person. */
export type ThreadStretch = 'through' | 'begins' | 'ends'

const STRETCHES: Record<ThreadStretch, string> = {
  through: 'inset-y-0',
  begins: 'top-[1.3125rem] bottom-0',
  ends: 'top-0 h-[1.3125rem]',
}

/**
 * One stretch of the line of a compact `rt-thread`, at the left edge of its container. Past
 * the legendary line it is dashed. It repeats what the rows say, so it is hidden from a
 * screen reader. Its measures are in rem: it grows with the text beside it.
 */
@Component({
  selector: 'rt-thread-line',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'class': 'pointer-events-none absolute inset-0', 'aria-hidden': 'true' },
  template: `<span [class]="classes()"></span>`,
})
export class RtThreadLineComponent {
  /** `null` for a line that ends before any grandparent: it takes the ink. */
  readonly branch = input.required<BranchSlot | null>()
  readonly legendary = input(false)
  readonly stretch = input<ThreadStretch>('through')

  protected readonly classes = computed(() => {
    const branch = this.branch()
    return (
      `absolute left-[0.375rem] ${STRETCHES[this.stretch()]} ` +
      (this.legendary()
        ? 'border-l-2 border-dashed border-hairline-strong'
        : `w-[3px] ${branch === null ? 'bg-ink-2' : BRANCH_FILLS[branch]}`)
    )
  })
}
