import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import type { BranchSlot } from '../branch/branch'
import { BRANCH_FILLS } from '../branch/branch-fill'
import { RtIconComponent } from '../icon/icon.component'

const ROW =
  'ring-inside grid min-h-(--row) w-full cursor-pointer grid-cols-[1.25rem_minmax(0,1fr)_minmax(0,auto)_1.5rem] ' +
  'items-center gap-x-2 py-2 text-left text-ink-1 transition-colors'

/**
 * One line of a ranking, longest first, on a `<button>`: its place, the
 * person at its end, a bar for its length, and how far it goes. One of the
 * list is `selected`, with four cues: wash, line, weight and check.
 */
@Component({
  selector: 'button[rt-ranked-line]',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'classes()',
    '[attr.aria-pressed]': 'selected()',
  },
  template: `
    <span class="type-title text-center">{{ rank() }}</span>
    <span class="min-w-0">
      <span
        [class]="
          'block wrap-anywhere ' +
          (legendaryLabel() ? 'type-name-legendary text-ink-2' : 'type-name-row')
        "
        >{{ name() }}</span
      >
      <span
        data-bar
        aria-hidden="true"
        [class]="'mt-1 block h-1 rounded-r-sm ' + fill()"
        [style.width.%]="width()"
      ></span>
      @if (legendaryLabel()) {
        <span class="type-caption mt-1 block wrap-anywhere text-ink-2">{{ legendaryLabel() }}</span>
      }
    </span>
    <span class="min-w-0 text-right wrap-anywhere">
      <span [class]="'type-year block ' + (selected() ? 'font-semibold' : '')">{{ length() }}</span>
      <span class="type-year block text-ink-2">{{ reach() }}</span>
    </span>
    @if (selected()) {
      <rt-icon class="text-accent" name="check" />
    } @else {
      <rt-icon class="text-accent" name="chevron-down" />
    }
  `,
})
export class RtRankedLineComponent {
  readonly rank = input.required<number>()
  /** The person at the end of the line. */
  readonly name = input.required<string>()
  /** How long it is, such as "68 gen.". */
  readonly length = input.required<string>()
  /** How far it goes, such as "hasta 50 a. C.". */
  readonly reach = input.required<string>()
  /** Set when the line ends past the legendary line, and says so. */
  readonly legendaryLabel = input<string>()
  /** Its length against the longest of the list, 0 to 1. */
  readonly share = input.required<number>()
  readonly branch = input.required<BranchSlot>()
  readonly selected = input(false)

  protected readonly fill = computed(() => BRANCH_FILLS[this.branch()])
  protected readonly width = computed(() => Math.min(1, Math.max(0, this.share())) * 100)
  protected readonly classes = computed(
    () => `${ROW} ${this.selected() ? 'line-selected bg-accent-soft' : 'hover:bg-surface-2'}`
  )
}
