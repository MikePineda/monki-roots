import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core'
import type { BranchSlot } from '../branch/branch'
import { BRANCH_FILLS } from '../branch/branch-fill'
import { RtIconComponent } from '../icon/icon.component'

/**
 * The part of a compact `rt-thread` that is folded away: dots instead of the
 * line, and a button that shows or hides the persons after it.
 */
@Component({
  selector: 'li[rt-thread-gap]',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block' },
  template: `
    <span
      aria-hidden="true"
      class="pointer-events-none absolute inset-y-0 left-[0.375rem] flex flex-col justify-evenly"
    >
      @if (expanded()) {
        <span [class]="'w-[3px] flex-1 ' + fill()"></span>
      } @else {
        @for (dot of dots; track dot) {
          <span [class]="'size-[3px] rounded-full ' + fill()"></span>
        }
      }
    </span>
    <button
      type="button"
      class="type-body-strong ring-inside flex flex-wrap min-h-(--target) w-full cursor-pointer items-center gap-2 py-2 pl-[min(1.875rem,38px)] text-left text-accent transition-colors hover:text-accent-hover active:text-accent-pressed"
      [attr.aria-expanded]="expanded()"
      (click)="press.emit()"
    >
      <!-- With a very large text the chevron goes under words that need the whole row. -->
      <span class="min-w-0 flex-1 basis-[min-content] wrap-break-word">{{ label() }}</span>
      <rt-icon [name]="expanded() ? 'chevron-up' : 'chevron-down'" />
    </button>
  `,
})
export class RtThreadGapComponent {
  readonly label = input.required<string>()
  readonly expanded = input.required<boolean>()
  readonly branch = input<BranchSlot | null>(null)
  readonly legendary = input(false)
  readonly press = output<void>()

  protected readonly dots = [1, 2, 3, 4, 5]
  protected readonly fill = computed(() => {
    const branch = this.branch()
    if (this.legendary()) return 'bg-hairline-strong'
    return branch === null ? 'bg-ink-2' : BRANCH_FILLS[branch]
  })
}
