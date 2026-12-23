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

const SEGMENT =
  'type-label ring-inside flex min-h-(--button) min-w-0 cursor-pointer flex-col items-center ' +
  'justify-center px-1 py-1 text-ink-1 transition-colors disabled:cursor-default ' +
  'disabled:bg-surface-2 disabled:text-ink-3'

/**
 * Switches between two to four views of the same thing. The selected segment
 * has three cues: wash, line and weight.
 */
@Component({
  selector: 'rt-segmented-control',
  imports: [RtBranchMarkerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'class':
      'grid auto-cols-fr grid-flow-col divide-x divide-hairline overflow-hidden rounded-md border border-hairline-strong',
    'role': 'group',
    '[attr.aria-label]': 'label()',
    '[attr.data-testid]': 'testId()',
  },
  template: `
    @for (option of options(); track option.value) {
      <button
        type="button"
        [class]="option.value === value() ? selected : idle"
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
          <span class="min-w-0 wrap-anywhere hyphens-auto">{{ option.label }}</span>
        </span>
        @if (option.detail) {
          <span
            [class]="'type-caption tabular-nums ' + (option.disabled ? 'text-ink-3' : 'text-ink-2')"
            >{{ option.detail }}</span
          >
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

  protected readonly selected = `${SEGMENT} line-selected bg-accent-soft font-semibold`
  protected readonly idle = `${SEGMENT} enabled:hover:bg-surface-2`
}
