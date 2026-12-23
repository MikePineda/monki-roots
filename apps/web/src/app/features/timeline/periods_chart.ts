import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { GrandparentBranch } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import type { TimelinePeriod } from '../../core/tree/tree_view_models'
import { numberText } from '../../domain/number_text'
import { periodText } from '../../domain/timeline/period_text'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import { RtChartFrameComponent } from '../../shared/ui/chart-frame/chart-frame.component'
import { RtChartTableDirective } from '../../shared/ui/chart-frame/chart-table.directive'
import { RtChartViewDirective } from '../../shared/ui/chart-frame/chart-view.directive'
import {
  RtPeriodBarsComponent,
  type PeriodBar,
} from '../../shared/ui/period-bars/period-bars.component'
import { RtTableComponent } from '../../shared/ui/table/table.component'

/** How many ancestors were alive in each period, the latest first, by grandparent. */
@Component({
  selector: 'app-periods-chart',
  imports: [
    RtChartFrameComponent,
    RtChartTableDirective,
    RtChartViewDirective,
    RtPeriodBarsComponent,
    RtTableComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-chart-frame
      data-testid="timeline.periods"
      [level]="3"
      [heading]="finding()"
      [measure]="'timeline.periods.measure' | transloco"
      [viewLabel]="'fan.view' | transloco"
      [chartLabel]="'fan.chart' | transloco"
      [tableLabel]="'fan.table' | transloco"
    >
      <rt-period-bars
        rtChartView
        [label]="'timeline.periods.title' | transloco"
        [bars]="bars()"
        [legend]="legend()"
        [selected]="selected()"
        (choose)="pick($event)"
      />
      <table rt-table rtChartTable [attr.aria-label]="'timeline.periods.title' | transloco">
        <thead>
          <tr>
            <th scope="col">{{ 'timeline.periods.period' | transloco }}</th>
            <th scope="col">{{ 'timeline.periods.split' | transloco }}</th>
            <th scope="col">{{ 'timeline.periods.total' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (bar of bars(); track bar.id) {
            <tr>
              <th scope="row">{{ bar.label }}</th>
              <td>{{ bar.description }}</td>
              <td>{{ bar.text }}</td>
            </tr>
          }
        </tbody>
      </table>
    </rt-chart-frame>
  `,
})
export class PeriodsChart {
  private readonly texts = inject(PhraseTexts)

  /** Oldest first. */
  readonly periods = input.required<readonly TimelinePeriod[]>()
  readonly periodYears = input.required<number>()
  readonly year = input.required<number>()
  readonly grandparents = input.required<readonly GrandparentBranch[]>()
  readonly names = input.required<Record<GrandparentBranch, string>>()
  readonly choose = output<TimelinePeriod>()

  protected readonly legend = computed(() => [
    ...this.grandparents().map((branch) => ({
      slot: GRANDPARENT_SLOTS[branch],
      label: this.texts.key('timeline.onlyThrough', { name: this.names()[branch] }),
    })),
    { slot: null, label: this.texts.key('timeline.periods.others') },
  ])
  protected readonly bars = computed(() =>
    this.periods()
      .map((period): PeriodBar => {
        const parts = [
          ...this.grandparents().map((branch) => ({
            slot: GRANDPARENT_SLOTS[branch],
            value: period.only[branch],
            name: this.names()[branch],
          })),
          {
            slot: null,
            value: period.several + period.parents,
            name: this.texts.key('timeline.periods.othersShort'),
          },
        ]
        return {
          id: String(period.from),
          label: this.name(period),
          text: this.number(period.total),
          parts,
          description:
            parts
              .filter(({ value }) => value > 0)
              .map(({ name, value }) => `${name} ${this.number(value)}`)
              .join(' · ') || this.texts.key('timeline.periods.nobody'),
        }
      })
      .reverse()
  )
  protected readonly selected = computed(() => {
    const year = this.year()
    const period = this.periods().find(({ from, to }) => from <= year && year <= to)
    return period && String(period.from)
  })
  /** The latest of the busiest ones. */
  protected readonly finding = computed(() => {
    const most = Math.max(...this.periods().map(({ total }) => total))
    const busiest = this.periods()
      .filter(({ total }) => total === most)
      .at(-1)
    return busiest === undefined
      ? ''
      : this.texts.key('timeline.periods.finding', {
          period: this.name(busiest),
          count: this.number(most),
        })
  })

  protected pick(id: string): void {
    const period = this.periods().find(({ from }) => String(from) === id)
    if (period) this.choose.emit(period)
  }

  private name(period: TimelinePeriod): string {
    const { texts } = this
    return texts.say(periodText(period, this.periodYears(), texts.language()))
  }

  private number(value: number): string {
    return numberText(value, this.texts.language())
  }
}
