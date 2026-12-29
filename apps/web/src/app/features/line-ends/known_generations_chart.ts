import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import type { KnownGeneration } from '../../core/tree/tree_view_models'
import { numberText } from '../../domain/number_text'
import {
  RtChartFrameComponent,
  type ChartShows,
} from '../../shared/ui/chart-frame/chart-frame.component'
import { RtChartTableDirective } from '../../shared/ui/chart-frame/chart-table.directive'
import { RtChartViewDirective } from '../../shared/ui/chart-frame/chart-view.directive'
import { RtShareBarsComponent } from '../../shared/ui/share-bars/share-bars.component'
import { RtTableComponent } from '../../shared/ui/table/table.component'

/** How many ancestors of each generation somebody has recorded, of those there is room for. */
@Component({
  selector: 'app-known-generations-chart',
  imports: [
    RtChartFrameComponent,
    RtChartTableDirective,
    RtChartViewDirective,
    RtShareBarsComponent,
    RtTableComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-chart-frame
      data-testid="lineEnds.generations"
      [level]="3"
      [heading]="finding()"
      [measure]="'lineEnds.generations.measure' | transloco"
      [shows]="shows()"
    >
      <rt-share-bars rtChartView [bars]="rows()" />
      <table
        rt-table
        roomy
        rtChartTable
        [attr.aria-label]="'lineEnds.generations.title' | transloco"
      >
        <thead>
          <tr>
            <th scope="col">{{ 'lineEnds.generations.generation' | transloco }}</th>
            <th scope="col">{{ 'lineEnds.generations.known' | transloco }}</th>
            <th scope="col">{{ 'lineEnds.generations.expected' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <th scope="row">{{ row.id }}. {{ row.name }}</th>
              <td>{{ row.known }}</td>
              <td>{{ row.expected }}</td>
            </tr>
          }
        </tbody>
      </table>
    </rt-chart-frame>
  `,
})
export class KnownGenerationsChart {
  private readonly texts = inject(PhraseTexts)

  readonly generations = input.required<readonly KnownGeneration[]>()
  readonly shows = input.required<ChartShows>()

  protected readonly rows = computed(() =>
    this.generations().map((generation) => {
      const known = this.number(generation.known)
      const expected = this.number(generation.expected)
      const name = this.texts.key(`lineEnds.generations.name.${generation.generation}`)
      return {
        ...{ id: generation.generation, name, known, expected },
        label: this.texts.key('lineEnds.generations.knownOf', { known, expected, name }),
        share: generation.known / generation.expected,
      }
    })
  )
  /** The last generation with nobody missing up to it. */
  protected readonly finding = computed(() => {
    const generations = this.generations()
    const gap = generations.findIndex(({ known, expected }) => known < expected)
    const complete = gap === -1 ? generations.length : gap
    return complete === 0
      ? this.texts.key('lineEnds.generations.incomplete', {
          known: this.number(generations[0].known),
          expected: this.number(generations[0].expected),
        })
      : this.texts.key('lineEnds.generations.complete', { generation: this.number(complete) })
  })

  private number(value: number): string {
    return numberText(value, this.texts.language())
  }
}
