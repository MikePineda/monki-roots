import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  signal,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { SurnameGeneration } from '../../core/tree/tree_view_models'
import { surnameBlur, unsharedPart } from '../../domain/surnames/surname_blur'
import { surnameGenerationsShown } from '../../domain/surnames/surname_generations_shown'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import {
  RtChartFrameComponent,
  type ChartView,
} from '../../shared/ui/chart-frame/chart-frame.component'
import { RtChartTableDirective } from '../../shared/ui/chart-frame/chart-table.directive'
import { RtChartViewDirective } from '../../shared/ui/chart-frame/chart-view.directive'
import { RtSectionComponent } from '../../shared/ui/section/section.component'
import { RtShareBarsComponent } from '../../shared/ui/share-bars/share-bars.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTableComponent } from '../../shared/ui/table/table.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { SurnameTexts } from './surname_texts'

/** How many surnames there are in each generation, and where they become a blur. */
@Component({
  selector: 'app-surname-generations-section',
  imports: [
    RtButtonComponent,
    RtChartFrameComponent,
    RtChartTableDirective,
    RtChartViewDirective,
    RtSectionComponent,
    RtShareBarsComponent,
    RtStackComponent,
    RtTableComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-section [heading]="'surnames.generations.title' | transloco">
      <p rtText="lead" data-testid="surnames.richest">{{ richest() }}</p>
      <rt-chart-frame
        data-testid="surnames.generations"
        [level]="3"
        [heading]="conclusion()"
        [lead]="'surnames.generations.lead' | transloco"
        [measure]="'surnames.generations.measure' | transloco"
        [viewLabel]="'fan.view' | transloco"
        [chartLabel]="'fan.chart' | transloco"
        [tableLabel]="'fan.table' | transloco"
        [(view)]="look"
      >
        <rt-share-bars rtChartView [bars]="shown()" />
        <table rt-table rtChartTable [attr.aria-label]="'surnames.generations.title' | transloco">
          <thead>
            <tr>
              <th scope="col">{{ 'surnames.generations.generation' | transloco }}</th>
              <th scope="col">{{ 'surnames.generations.known' | transloco }}</th>
              <th scope="col">{{ 'surnames.generations.named' | transloco }}</th>
              <th scope="col">{{ 'surnames.generations.distinct' | transloco }}</th>
              <th scope="col">{{ 'surnames.generations.unshared' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of shown(); track row.id) {
              <tr>
                <th scope="row">{{ row.id }}</th>
                <td>{{ row.known }}</td>
                <td>{{ row.named }}</td>
                <td>{{ row.distinct }}</td>
                <td>{{ row.unshared }}</td>
              </tr>
            }
          </tbody>
        </table>
      </rt-chart-frame>
      @if (rows().length > limit()) {
        <rt-stack direction="row">
          <button
            rt-button
            type="button"
            variant="text"
            data-testid="surnames.allGenerations"
            [attr.aria-expanded]="isWhole()"
            (click)="isWhole.set(!isWhole())"
          >
            @if (isWhole()) {
              {{ 'surnames.generations.less' | transloco }}
            } @else {
              {{ 'surnames.generations.all' | transloco: { count: rows().length } }}
            }
          </button>
        </rt-stack>
      }
    </rt-section>
  `,
})
export class SurnameGenerationsSection {
  private readonly texts = inject(SurnameTexts)

  /** Never empty. */
  readonly generations = input.required<readonly SurnameGeneration[]>()
  readonly look = model.required<ChartView>()

  protected readonly limit = computed(() => surnameGenerationsShown(this.generations()))
  protected readonly isWhole = signal(false)

  protected readonly rows = computed(() =>
    this.generations().map((row) => {
      const known = this.texts.number(row.ancestors)
      const named = this.texts.number(row.withSurname)
      const distinct = this.texts.number(row.distinct)
      const unshared = this.texts.number(row.unshared)
      return {
        ...{ id: row.generation, share: unsharedPart(row) },
        ...{ known, named, distinct, unshared },
        label: this.texts.key('surnames.generations.bar', {
          generation: this.texts.number(row.generation),
          ...{ unshared, named },
        }),
      }
    })
  )
  protected readonly shown = computed(() =>
    this.isWhole() ? this.rows() : this.rows().slice(0, this.limit())
  )
  /** What the bars show, which is what the chart is called. */
  protected readonly conclusion = computed(() => {
    const found = surnameBlur(this.generations())
    if (found === null) return this.texts.key('surnames.generations.few')
    const { generation, unshared, withSurname } = found.generation
    return this.texts.key(`surnames.generations.${found.isBlur ? 'blur' : 'closest'}`, {
      generation: this.texts.number(generation),
      unshared: this.texts.number(unshared),
      count: this.texts.number(withSurname),
    })
  })
  protected readonly richest = computed(() => {
    const most = this.generations().reduce((best, one) =>
      one.distinct > best.distinct ? one : best
    )
    return this.texts.key('surnames.generations.richest', {
      generation: this.texts.number(most.generation),
      count: this.texts.number(most.distinct),
    })
  })
}
