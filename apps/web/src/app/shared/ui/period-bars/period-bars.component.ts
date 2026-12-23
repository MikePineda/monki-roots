import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core'
import type { BranchSlot } from '../branch/branch'
import { BRANCH_FILLS } from '../branch/branch-fill'
import { RtBranchMarkerComponent } from '../branch/branch-marker.component'

/** A part of a bar: a grandparent, or `null` for those of no single one. */
export interface PeriodPart {
  slot: BranchSlot | null
  value: number
}

export interface PeriodBar {
  id: string
  label: string
  /** The whole, as it is shown. */
  text: string
  /** The parts in words, for whoever does not see the bar. */
  description: string
  /** In the same order in every bar. */
  parts: readonly PeriodPart[]
}

export interface PeriodLegendEntry {
  slot: BranchSlot | null
  label: string
}

/**
 * Stacked bars on one scale, one for each stretch of time. Each row is a
 * button that chooses its period; the chosen one is washed and underlined. The
 * legend gives every colour its marker and its name.
 */
@Component({
  selector: 'rt-period-bars',
  imports: [RtBranchMarkerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-3' },
  template: `
    <ul role="list" class="type-caption flex flex-wrap gap-x-4 gap-y-1 text-ink-2">
      @for (entry of legend(); track entry.slot) {
        <li class="flex min-w-0 items-center gap-2">
          @if (entry.slot; as slot) {
            <rt-branch-marker [slot]="slot" />
          } @else {
            <span class="h-1.5 w-3 shrink-0 bg-ink-2" aria-hidden="true"></span>
          }
          <span class="min-w-0 wrap-anywhere">{{ entry.label }}</span>
        </li>
      }
    </ul>
    <ul role="list" class="flex flex-col" [attr.aria-label]="label()">
      @for (row of rows(); track row.bar.id) {
        <li>
          <button
            type="button"
            data-testid="period.bar"
            [class]="row.bar.id === selected() ? chosen : idle"
            [attr.aria-pressed]="row.bar.id === selected()"
            (click)="choose.emit(row.bar.id)"
          >
            <span class="flex items-baseline justify-between gap-3">
              <span class="min-w-0 wrap-anywhere">{{ row.bar.label }}</span>
              <span class="shrink-0 font-semibold tabular-nums">{{ row.bar.text }}</span>
            </span>
            <span class="sr-only">{{ row.bar.description }}</span>
            <span class="flex h-4.5 gap-px" aria-hidden="true">
              @for (part of row.parts; track part.slot) {
                <span
                  data-part
                  [class]="'min-w-0.5 last:rounded-r-sm ' + part.colour"
                  [style.width.%]="part.share"
                ></span>
              }
            </span>
          </button>
        </li>
      }
    </ul>
  `,
})
export class RtPeriodBarsComponent {
  /** Name of the list. */
  readonly label = input.required<string>()
  readonly bars = input.required<readonly PeriodBar[]>()
  readonly legend = input.required<readonly PeriodLegendEntry[]>()
  /** Id of the chosen period. */
  readonly selected = input<string>()
  readonly choose = output<string>()

  protected readonly idle =
    'type-label ring-inside flex min-h-(--target) w-full cursor-pointer flex-col justify-center gap-1 ' +
    'pt-1 pb-2 text-left text-ink-1 transition-colors hover:bg-surface-2'
  protected readonly chosen = `${this.idle} line-selected bg-accent-soft font-semibold`

  protected readonly rows = computed(() => {
    const total = ({ parts }: PeriodBar) => parts.reduce((sum, { value }) => sum + value, 0)
    const longest = Math.max(1, ...this.bars().map(total))
    return this.bars().map((bar) => ({
      bar,
      parts: bar.parts
        .filter(({ value }) => value > 0)
        .map(({ slot, value }) => ({
          slot,
          share: (value / longest) * 100,
          colour: slot === null ? 'bg-ink-2' : BRANCH_FILLS[slot],
        })),
    }))
  })
}
