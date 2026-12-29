import { ChangeDetectionStrategy, Component, input, model } from '@angular/core'
import type { BranchSlot } from '../branch/branch'
import { RtBranchMarkerComponent } from '../branch/branch-marker.component'

export interface Segment<T extends string = string> {
  value: T
  label: string
  /** A short second line, such as a count. */
  detail?: string
  branch?: BranchSlot
  /** Language of the label, when it is not the page's. */
  lang?: string
  /** Shown, but there is nothing to see there; say why in `detail`. */
  disabled?: boolean
}

/** 24px corners make a pill of a segment of one line, and keep one of two lines soft. */
const SEGMENT =
  'type-label flex min-h-(--target) min-w-min flex-1 cursor-pointer flex-col items-center justify-center ' +
  'rounded-lg px-1 py-1 transition-colors disabled:cursor-default disabled:border-dashed ' +
  'disabled:border-hairline-strong disabled:bg-surface-2 disabled:text-ink-3'
const CHOSEN = 'border border-ink-1 bg-ink-1 font-bold text-surface-0'
const IDLE = 'border border-hairline-strong text-ink-1 enabled:hover:bg-surface-2'
/** The marker of a branch reads on its own tint and not on ink: there the edge says "chosen". */
const TINTS: Record<BranchSlot, string> = {
  1: 'bg-branch-1-soft',
  2: 'bg-branch-2-soft',
  3: 'bg-branch-3-soft',
  4: 'bg-branch-4-soft',
}

/**
 * A choice among two to four settings, or up to six numbers: pills that share the row,
 * 6px apart; with large text the ones that do not fit take the next, and no word is cut. The chosen one is filled with ink and heavier. A segment of a grandparent stands on
 * the tint of the branch, and the chosen one has an edge of ink instead of the fill.
 *
 * For the modes of a page use `rt-mode-tabs`.
 */
@Component({
  selector: 'rt-segmented-control',
  imports: [RtBranchMarkerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'class': 'flex flex-wrap gap-1.5',
    'role': 'group',
    '[attr.aria-label]': 'label()',
    '[attr.data-testid]': 'testId()',
  },
  template: `
    @for (option of options(); track option.value) {
      <button
        type="button"
        [class]="classes(option)"
        [disabled]="option.disabled ?? false"
        [attr.aria-pressed]="option.value === value()"
        [attr.lang]="option.lang ?? null"
        [attr.data-testid]="testId() ? testId() + '.' + option.value : null"
        (click)="value.set(option.value)"
      >
        <span class="flex max-w-full items-center gap-1">
          @if (option.branch; as slot) {
            <rt-branch-marker [slot]="slot" />
          }
          <span class="min-w-0 wrap-break-word">{{ option.label }}</span>
        </span>
        @if (option.detail) {
          <span [class]="'type-caption tabular-nums ' + detailInk(option)">{{
            option.detail
          }}</span>
        }
      </button>
    }
  `,
})
export class RtSegmentedControlComponent<T extends string = string> {
  /** What is being switched: the name of the group. */
  readonly label = input.required<string>()
  readonly options = input.required<readonly Segment<T>[]>()
  readonly value = model.required<T>()
  /** Test id of the group; each segment adds its value: `shell.theme.dark`. */
  readonly testId = input<string>()

  protected classes(option: Segment<T>): string {
    const isChosen = option.value === this.value()
    if (option.branch === undefined) return `${SEGMENT} ${isChosen ? CHOSEN : IDLE}`
    const edge = isChosen ? 'border-ink-1 font-bold' : 'border-transparent'
    return `${SEGMENT} border-2 text-ink-1 ${TINTS[option.branch]} ${edge}`
  }

  protected detailInk(option: Segment<T>): string {
    if (option.disabled) return 'text-ink-3'
    // On the fill of ink the second line is paper too.
    return option.value === this.value() && option.branch === undefined ? '' : 'text-ink-2'
  }
}
