import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import type { BranchSlot } from '../branch/branch'
import { RtBranchMarkerComponent } from '../branch/branch-marker.component'

/** Steps of the century ramp, oldest first. */
export type CenturyStep = 1 | 2 | 3 | 4 | 5 | 6

export interface Bar {
  label: string
  value: number
  /** The value as it is shown; by default the plain number. */
  text?: string
  branch?: BranchSlot
  century?: CenturyStep
}

const BRANCHES: Record<BranchSlot, string> = {
  1: 'bg-branch-1',
  2: 'bg-branch-2',
  3: 'bg-branch-3',
  4: 'bg-branch-4',
}
const CENTURIES: Record<CenturyStep, string> = {
  1: 'bg-century-1',
  2: 'bg-century-2',
  3: 'bg-century-3',
  4: 'bg-century-4',
  5: 'bg-century-5',
  6: 'bg-century-6',
}

/**
 * Horizontal bars on one scale, each labelled with its value. A bar takes the
 * colour of its branch or century; a single series uses ink.
 */
@Component({
  selector: 'rt-bar-chart',
  imports: [RtBranchMarkerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul class="type-label flex flex-col" role="list">
      @for (row of rows(); track row.bar.label) {
        <li class="grid min-h-9 grid-cols-[6rem_minmax(0,1fr)_3rem] items-center gap-2">
          <span class="flex min-w-0 items-center gap-2">
            @if (row.bar.branch; as slot) {
              <rt-branch-marker [slot]="slot" />
            }
            <span class="min-w-0 wrap-anywhere">{{ row.bar.label }}</span>
          </span>
          <span aria-hidden="true">
            <span
              data-bar
              [class]="'block h-4.5 rounded-r-sm ' + row.colour"
              [style.width.%]="row.share"
            ></span>
          </span>
          <span class="text-right font-semibold tabular-nums">
            {{ row.bar.text ?? row.bar.value }}
          </span>
        </li>
      }
    </ul>
  `,
})
export class RtBarChartComponent {
  readonly bars = input.required<readonly Bar[]>()

  protected readonly rows = computed(() => {
    const longest = Math.max(0, ...this.bars().map((bar) => bar.value))
    return this.bars().map((bar) => ({
      bar,
      share: longest === 0 ? 0 : (bar.value / longest) * 100,
      colour: bar.branch ? BRANCHES[bar.branch] : bar.century ? CENTURIES[bar.century] : 'bg-ink-2',
    }))
  })
}
