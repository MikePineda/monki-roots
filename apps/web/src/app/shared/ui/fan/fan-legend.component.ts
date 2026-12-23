import { NgTemplateOutlet } from '@angular/common'
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core'
import type { BranchSlot } from '../branch/branch'
import { RtBranchMarkerComponent } from '../branch/branch-marker.component'
import { FAN_SHAPES, type FanTone } from './fan-tones'

export interface FanLegendEntry {
  id: string
  tone: FanTone
  label: string
  /** How many sectors, as it is shown. */
  count: string
  /** Adds the shape of the grandparent. */
  slot?: BranchSlot | null
  /** Written in the sectors. */
  code?: string | null
  /** Set on every entry that is one of several choices. */
  selected?: boolean
}

const ROW = 'type-label flex min-w-0 items-center gap-2 text-ink-1'
const CHOICE =
  `${ROW} ring-inside w-full cursor-pointer rounded-sm border px-2 text-left transition-colors ` +
  'min-h-(--target)'

/** What each colour of an `rt-fan` means, always in words, with how many there are. */
@Component({
  selector: 'rt-fan-legend',
  imports: [NgTemplateOutlet, RtBranchMarkerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul
      role="list"
      class="grid grid-cols-[repeat(auto-fill,minmax(min(9.5rem,100%),1fr))] gap-x-4 gap-y-1"
      [attr.aria-label]="label()"
    >
      @for (entry of entries(); track entry.id) {
        <li class="flex min-w-0">
          @if (entry.selected !== undefined) {
            <button
              type="button"
              data-testid="fan.legend.choice"
              [class]="entry.selected ? selected : idle"
              [attr.aria-pressed]="entry.selected"
              (click)="choose.emit(entry.id)"
            >
              <ng-container [ngTemplateOutlet]="content" [ngTemplateOutletContext]="{ entry }" />
            </button>
          } @else {
            <div data-testid="fan.legend.entry" [class]="row">
              <ng-container [ngTemplateOutlet]="content" [ngTemplateOutletContext]="{ entry }" />
            </div>
          }
        </li>
      }
    </ul>
    <ng-template #content let-entry="entry">
      @if (entry.slot) {
        <rt-branch-marker [slot]="entry.slot" />
      } @else {
        <svg class="h-4 w-6 shrink-0" viewBox="0 0 24 16" aria-hidden="true" focusable="false">
          <rect x="1" y="1" width="22" height="14" [attr.class]="shapes[toneOf(entry)]" />
        </svg>
      }
      @if (entry.code) {
        <span class="shrink-0 font-semibold">{{ entry.code }}</span>
      }
      <span class="min-w-0 flex-1 wrap-anywhere">{{ entry.label }}</span>
      <span class="shrink-0 text-ink-2 tabular-nums">{{ entry.count }}</span>
    </ng-template>
  `,
})
export class RtFanLegendComponent {
  readonly label = input.required<string>()
  readonly entries = input.required<readonly FanLegendEntry[]>()
  /** The `id` of the entry that was pressed. */
  readonly choose = output<string>()

  protected readonly shapes = FAN_SHAPES
  /** A template of its own has no types. */
  protected readonly toneOf = ({ tone }: FanLegendEntry) => tone
  protected readonly row = `${ROW} min-h-8 w-full`
  protected readonly selected = `${CHOICE} line-selected border-accent bg-accent-soft font-semibold`
  protected readonly idle = `${CHOICE} border-hairline-strong hover:bg-surface-2`
}
