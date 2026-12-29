import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import type { BranchSlot } from '../branch/branch'
import { BRANCH_FILLS } from '../branch/branch-fill'
import { RtIconComponent } from '../icon/icon.component'
import { RtThreadComponent } from './thread.component'

/**
 * The part of an `rt-thread` that is folded away: a button that shows or hides the persons
 * after it. In a compact one, dots stand beside it instead of the line.
 */
@Component({
  selector: 'li[rt-thread-gap]',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'rowClasses()' },
  template: `
    @if (compact()) {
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
    }
    <button
      type="button"
      [class]="buttonClasses()"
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

  protected readonly compact = inject(RtThreadComponent).compact
  protected readonly rowClasses = computed(() =>
    this.compact() ? 'relative block' : 'block border-t border-hairline'
  )
  protected readonly buttonClasses = computed(
    () =>
      'type-body-strong ring-inside flex w-full flex-wrap cursor-pointer items-center gap-2 py-2 text-left ' +
      'text-accent transition-colors hover:text-accent-hover active:text-accent-pressed ' +
      (this.compact() ? 'min-h-(--target) pl-[min(1.875rem,38px)]' : 'min-h-(--row-setting)')
  )
  protected readonly dots = [1, 2, 3, 4, 5]
  protected readonly fill = computed(() => {
    const branch = this.branch()
    if (this.legendary()) return 'bg-hairline-strong'
    return branch === null ? 'bg-ink-2' : BRANCH_FILLS[branch]
  })
}
