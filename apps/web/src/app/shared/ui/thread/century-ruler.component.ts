import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import type { BranchSlot } from '../branch/branch'
import { BRANCH_FILLS } from '../branch/branch-fill'
import { CENTURY_FILLS, type CenturyStep } from '../century/century-fill'

/** Where the thread is in this stretch: it begins or ends at the node of the first and the last person. */
export type ThreadStretch = 'through' | 'begins' | 'ends' | 'none'

const STRETCHES: Record<ThreadStretch, string> = {
  through: 'inset-y-0',
  begins: 'top-[1.3125rem] bottom-0',
  ends: 'top-0 h-[1.3125rem]',
  none: 'hidden',
}

/**
 * One stretch of the century ruler with the thread beside it. It fills its
 * container and counts rows, not years. Past the legendary line both are
 * dashed and the ruler has no fill. All of it repeats what the rows say, so
 * it is hidden from a screen reader.
 *
 * Its measures are in rem: the columns grow with the text beside them.
 */
@Component({
  selector: 'rt-century-ruler',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'class': 'pointer-events-none absolute inset-0', 'aria-hidden': 'true' },
  template: `
    @if (!compact()) {
      <span [class]="rulerClasses()"></span>
    }
    <span [class]="threadClasses()"></span>
    @if (mark() && !compact()) {
      <span class="absolute top-0 left-[2.75rem] w-[1.125rem] border-t-2 border-ink-1"></span>
      <span
        data-century
        class="type-caption absolute top-[0.25rem] left-0 w-[2.625rem] text-right font-semibold text-ink-2"
        >{{ mark() }}</span
      >
    }
  `,
})
export class RtCenturyRulerComponent {
  /** `null` for a line that ends before any grandparent: it takes the ink. */
  readonly branch = input.required<BranchSlot | null>()
  /** Without a step nobody on the line has a year, and the ruler is empty. */
  readonly century = input<CenturyStep | null>(null)
  /** Name of the century that begins here. */
  readonly mark = input<string | null>(null)
  readonly legendary = input(false)
  readonly stretch = input<ThreadStretch>('through')
  /** Only the thread, at the left edge. */
  readonly compact = input(false)

  protected readonly rulerClasses = computed(() => {
    const step = this.century()
    const fill = step === null ? '' : CENTURY_FILLS[step]
    return (
      'absolute inset-y-0 left-[3rem] w-[0.625rem] border-x border-hairline-strong ' +
      (this.legendary() ? 'border-dashed' : fill)
    )
  })
  protected readonly threadClasses = computed(() => {
    const branch = this.branch()
    return (
      `absolute ${this.compact() ? 'left-[0.375rem]' : 'left-[5.1875rem]'} ${STRETCHES[this.stretch()]} ` +
      (this.legendary()
        ? 'border-l-2 border-dashed border-hairline-strong'
        : `w-[3px] ${branch === null ? 'bg-ink-2' : BRANCH_FILLS[branch]}`)
    )
  })
}
