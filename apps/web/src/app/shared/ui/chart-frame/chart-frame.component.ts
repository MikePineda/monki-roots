import {
  type AfterContentInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  input,
  model,
} from '@angular/core'
import {
  RtSegmentedControlComponent,
  type Segment,
} from '../segmented-control/segmented-control.component'
import { RtChartTableDirective } from './chart-table.directive'

export type ChartView = 'chart' | 'table'
/** `switch` leaves the choice to a control in the frame; the others are the page's to say. */
export type ChartShows = 'switch' | ChartView | 'both'

let created = 0

/**
 * The card around every chart: the finding as its title, the drawing (`rtChartView`) or its
 * table (`rtChartTable`), and the name of the measure. A chart without a table is an error.
 *
 * What it `shows` is for the page to say: both on a desktop, and on a phone the drawing,
 * with the table under "Más opciones" or as a mode. A frame that is told nothing has a
 * switch of its own.
 */
@Component({
  selector: 'rt-chart-frame',
  imports: [RtSegmentedControlComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <figure
      class="flex flex-col gap-3 rounded-md bg-surface-1 p-4"
      [attr.aria-labelledby]="headingId"
    >
      <div
        class="type-title text-pretty wrap-break-word"
        role="heading"
        [attr.aria-level]="level()"
        [id]="headingId"
      >
        {{ heading() }}
      </div>
      @if (lead()) {
        <p class="type-label wrap-anywhere text-ink-2" data-lead>{{ lead() }}</p>
      }
      @if (shows() === 'switch') {
        <rt-segmented-control [label]="viewLabel()" [options]="views()" [(value)]="view" />
      }
      @if (shown() !== 'table') {
        <ng-content select="[rtChartView]" />
      }
      @if (shown() !== 'chart') {
        <ng-content select="[rtChartTable]" />
      }
      <figcaption class="type-caption wrap-anywhere text-ink-3">{{ measure() }}</figcaption>
    </figure>
  `,
})
export class RtChartFrameComponent implements AfterContentInit {
  /** The finding, not the name of the chart. */
  readonly heading = input.required<string>()
  /** What one mark says, under the title, when it takes a sentence to read the drawing. */
  readonly lead = input<string>()
  /** What the numbers count. */
  readonly measure = input.required<string>()
  readonly shows = input<ChartShows>('switch')
  /** Name of the switch, and of its two views. */
  readonly viewLabel = input('')
  readonly chartLabel = input('')
  readonly tableLabel = input('')
  readonly view = model<ChartView>('chart')
  /** Heading level, so it fits the outline of its page. */
  readonly level = input(2)

  private readonly table = contentChild(RtChartTableDirective)

  protected readonly shown = computed(() => {
    const shows = this.shows()
    return shows === 'switch' ? this.view() : shows
  })
  protected readonly headingId = `rt-chart-frame-${++created}`
  protected readonly views = computed<Segment<ChartView>[]>(() => [
    { value: 'chart', label: this.chartLabel() },
    { value: 'table', label: this.tableLabel() },
  ])

  ngAfterContentInit(): void {
    if (!this.table()) throw new Error('rt-chart-frame needs a table view: add rtChartTable')
  }
}
