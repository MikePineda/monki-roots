import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import type { LifeLinePerson } from '../../core/tree/tree_view_models'
import { personPath } from '../../domain/address/tree_path'
import { numberText } from '../../domain/number_text'
import { lifespanPhrase } from '../../domain/thread/lifespan_phrase'
import { lifeAxis } from '../../domain/timeline/life_axis'
import type { GrandparentSlot } from '../../domain/tree/grandparent_slot'
import { yearText } from '../../domain/year_text'
import { RtChartFrameComponent } from '../../shared/ui/chart-frame/chart-frame.component'
import { RtChartTableDirective } from '../../shared/ui/chart-frame/chart-table.directive'
import { RtChartViewDirective } from '../../shared/ui/chart-frame/chart-view.directive'
import { RtLifeBarsComponent } from '../../shared/ui/life-bars/life-bars.component'
import { RtTableComponent } from '../../shared/ui/table/table.component'
import { RtTablePersonComponent } from '../../shared/ui/table/table-person.component'

/** A line of the family, one life under the other on the same axis, from the viewer back. */
@Component({
  selector: 'app-life-line-chart',
  imports: [
    RouterLink,
    RtChartFrameComponent,
    RtChartTableDirective,
    RtChartViewDirective,
    RtLifeBarsComponent,
    RtTableComponent,
    RtTablePersonComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-chart-frame
      data-testid="timeline.line"
      [level]="3"
      [heading]="heading()"
      [measure]="measure()"
      [viewLabel]="'fan.view' | transloco"
      [chartLabel]="'fan.chart' | transloco"
      [tableLabel]="'fan.table' | transloco"
    >
      <rt-life-bars
        rtChartView
        [label]="heading()"
        [bars]="bars()"
        [branch]="slot()"
        [marks]="marks()"
        [rule]="rule()"
        [legend]="legend()"
      />
      <table rt-table rtChartTable [attr.aria-label]="heading()">
        <thead>
          <tr>
            <th scope="col">{{ 'fan.nameColumn' | transloco }}</th>
            <th scope="col">{{ 'fan.yearsColumn' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <th scope="row">
                <a
                  rt-table-person
                  [routerLink]="row.link"
                  [name]="row.name"
                  [detail]="row.relation"
                  [legendary]="row.legendary"
                ></a>
              </th>
              <td>{{ row.years }}</td>
            </tr>
          }
        </tbody>
      </table>
    </rt-chart-frame>
  `,
})
export class LifeLineChart {
  private readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)

  /** Those to draw, the viewer first. */
  readonly persons = input.required<readonly LifeLinePerson[]>()
  readonly slot = input.required<GrandparentSlot>()
  /** The year of the rule. */
  readonly year = input.required<number>()
  readonly untilYear = input.required<number>()

  protected readonly rows = computed(() => this.persons().map((person) => this.row(person)))
  private readonly axis = computed(() =>
    lifeAxis(
      this.persons().map(({ life }) => life),
      this.untilYear()
    )
  )
  /** Apart from the rule, so that sliding over the years moves nothing else. */
  protected readonly bars = computed(() => {
    const axis = this.axis()
    return this.rows().map(({ id, name, link, legendary, years, relation, life }) => ({
      ...{ id, name, link, legendary, detail: `${years} · ${relation}` },
      life: axis &&
        life && {
          start: axis.at(life.from.year) ?? 0,
          end: axis.at(life.to?.year ?? this.untilYear()) ?? 1,
          startIsEstimate: life.from.isEstimate,
          endIsEstimate: life.to?.isEstimate ?? false,
        },
    }))
  })
  protected readonly marks = computed(() =>
    (this.axis()?.marks ?? []).map(({ at, year }) => ({ at, label: this.yearOf(year) }))
  )
  protected readonly rule = computed(() => this.axis()?.at(this.year()) ?? null)

  protected readonly legend = computed(() => ({
    recorded: this.texts.key('timeline.line.recorded'),
    estimated: this.texts.key('timeline.line.estimated'),
    legendary: this.persons().some(({ legendary }) => legendary)
      ? this.texts.key('timeline.line.legendary')
      : null,
    // Always there: the chart does not grow or shrink while the year moves.
    rule: this.texts.key(this.rule() === null ? 'timeline.line.outside' : 'timeline.line.rule', {
      year: this.yearOf(this.year()),
    }),
  }))
  protected readonly heading = computed(() => {
    const name = this.persons().at(-1)?.name.trim()
    return name
      ? this.texts.key('thread.heading', { name })
      : this.texts.key('thread.headingHidden')
  })
  protected readonly measure = computed(() =>
    this.texts.key('timeline.line.measure', {
      count: numberText(this.persons().length, this.texts.language()),
    })
  )

  private row(person: LifeLinePerson) {
    const { texts } = this
    const language = texts.language()
    const { id, generation, living, life, legendary } = person
    const isViewer = generation === 0
    const lived = life && { birth: life.from, death: life.to, year: null }
    return {
      ...{ id, life, legendary, link: personPath(this.store.slug() ?? '', id) },
      name: isViewer
        ? texts.key('thread.you')
        : person.name.trim() || texts.key(living ? 'thread.living' : 'thread.unnamed'),
      years: [
        ...(lived ? [texts.say(lifespanPhrase(lived, language))] : []),
        ...(living ? [texts.key('lineEnds.alive')] : []),
        ...(!lived && !living ? [texts.key('thread.undated')] : []),
      ].join(' · '),
      relation: [
        isViewer
          ? texts.key('timeline.line.start')
          : texts.key('thread.step', {
              generation: numberText(generation, language),
              kinship: person.kinship[language],
            }),
        ...(legendary ? [texts.key('person.legendary')] : []),
      ].join(' · '),
    }
  }

  private yearOf(year: number): string {
    return yearText({ year, isEstimate: false }, this.texts.language())
  }
}
