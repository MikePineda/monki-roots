import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import type { LifeLinePerson } from '../../core/tree/tree_view_models'
import { personPath } from '../../domain/address/person_path'
import { numberText } from '../../domain/number_text'
import { lifespanPhrase } from '../../domain/thread/lifespan_phrase'
import { lifeAxis, type LifeAxis } from '../../domain/timeline/life_axis'
import type { GrandparentSlot } from '../../domain/tree/grandparent_slot'
import { yearsText } from '../../domain/timeline/period_text'
import { yearText } from '../../domain/year_text'
import { rowFace } from '../../layouts/people/row_face'
import {
  RtChartFrameComponent,
  type ChartShows,
} from '../../shared/ui/chart-frame/chart-frame.component'
import { RtChartTableDirective } from '../../shared/ui/chart-frame/chart-table.directive'
import { RtChartViewDirective } from '../../shared/ui/chart-frame/chart-view.directive'
import { RtLifeBarsComponent, type LifeBar } from '../../shared/ui/life-bars/life-bars.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTableComponent } from '../../shared/ui/table/table.component'
import { RtTablePersonComponent } from '../../shared/ui/table/table-person.component'
import { RtTableYearsComponent } from '../../shared/ui/table/table-years.component'
import { namePlaceholderKey } from '../../domain/tree/name_placeholder'
import { isSaidToLive } from '../../domain/tree/said_to_live'

/** A line of the family, one life under the other from the viewer back, in stretches on their own axis. */
@Component({
  selector: 'app-life-line-chart',
  imports: [
    RouterLink,
    RtChartFrameComponent,
    RtChartTableDirective,
    RtChartViewDirective,
    RtLifeBarsComponent,
    RtStackComponent,
    RtTableComponent,
    RtTablePersonComponent,
    RtTableYearsComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-chart-frame
      data-testid="timeline.line"
      [level]="3"
      [heading]="heading()"
      [measure]="'timeline.line.measure' | transloco"
      [shows]="shows()"
    >
      <rt-stack rtChartView>
        @for (block of blocks(); track block.id) {
          <rt-life-bars
            data-testid="life.block"
            [heading]="block.heading"
            [note]="block.note()"
            [bars]="block.bars"
            [branch]="slot()"
            [marks]="block.marks"
            [rule]="block.rule()"
            [ruleLabel]="yearOf(year())"
            [legend]="$first ? legend() : null"
          />
        }
      </rt-stack>
      <table rt-table roomy rtChartTable [attr.aria-label]="heading()">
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
                  [face]="row.face"
                  [detail]="row.relation"
                  [legendary]="row.legendary"
                ></a>
              </th>
              <td rt-table-years [years]="row.years"></td>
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
  private readonly face = rowFace()

  /** Everybody of the line, the viewer first: the table has them all. */
  readonly persons = input.required<readonly LifeLinePerson[]>()
  /** The stretches to draw. */
  readonly stretches = input.required<readonly (readonly LifeLinePerson[])[]>()
  readonly slot = input.required<GrandparentSlot>()
  /** The year of the rule. */
  readonly year = input.required<number>()
  readonly untilYear = input.required<number>()
  readonly shows = input.required<ChartShows>()

  protected readonly rows = computed(() => this.persons().map((person) => this.row(person)))

  /** Each on its own axis. The rule is apart: sliding over the years draws nothing else again. */
  protected readonly blocks = computed(() =>
    this.stretches().map((persons) => {
      const axis = lifeAxis(
        persons.map(({ life }) => life),
        this.untilYear()
      )
      return {
        id: persons[0].id,
        heading: this.blockHeading(persons, axis),
        bars: persons.map((person) => this.bar(person, axis)),
        marks: (axis?.marks ?? []).map(({ at, year }) => ({ at, label: this.yearOf(year) })),
        rule: computed(() => axis?.at(this.year()) ?? null),
        note: computed(() => this.note(axis)),
      }
    })
  )

  protected readonly legend = computed(() => ({
    recorded: this.texts.key('timeline.line.recorded'),
    estimated: this.texts.key('timeline.line.estimated'),
    legendary: this.persons().some(({ legendary }) => legendary)
      ? this.texts.key('timeline.line.legendary')
      : null,
  }))
  protected readonly heading = computed(() => {
    const name = this.persons().at(-1)?.name.trim()
    return name
      ? this.texts.key('thread.heading', { name })
      : this.texts.key('thread.headingHidden')
  })
  private blockHeading(persons: readonly LifeLinePerson[], axis: LifeAxis | null): string {
    const { texts } = this
    const language = texts.language()
    const [first, last] = [persons[0].generation, persons[persons.length - 1].generation]
    const [from, to] = [numberText(first, language), numberText(last, language)]
    const generations =
      first === last
        ? first === 0
          ? texts.key('thread.you')
          : texts.key('timeline.line.generation', { from })
        : texts.key(first === 0 ? 'timeline.line.fromYou' : 'timeline.line.generations', {
            ...(first !== 0 && { from }),
            to,
          })
    return axis === null ? generations : `${generations} · ${yearsText(axis, language)}`
  }

  private note(axis: LifeAxis | null): string {
    if (axis === null) return this.texts.key('timeline.line.undated')
    const year = this.year()
    const where = axis.at(year) !== null ? 'rule' : year < axis.from ? 'before' : 'after'
    return this.texts.key(`timeline.line.${where}`, { year: this.yearOf(year) })
  }

  private bar(person: LifeLinePerson, axis: LifeAxis | null): LifeBar {
    const { id, name, link, legendary, years, life, face } = this.row(person)
    const isLegend = legendary ? [this.texts.key('person.legendary')] : []
    // The heading has the generations: here they would not fit in one line.
    const relation =
      person.generation === 0
        ? this.texts.key('timeline.line.start')
        : this.texts.key('person.step', { kinship: person.kinship[this.texts.language()] })
    return {
      ...{ id, name, link, legendary, face },
      detail: [years, relation, ...isLegend].join(' · '),
      life: axis &&
        life && {
          start: axis.at(life.from.year) ?? 0,
          end: axis.at(life.to?.year ?? this.untilYear()) ?? 1,
          startIsEstimate: life.from.isEstimate,
          endIsEstimate: life.to?.isEstimate ?? false,
        },
    }
  }

  private row(person: LifeLinePerson) {
    const { texts } = this
    const language = texts.language()
    const { id, generation, living, life, legendary } = person
    const isViewer = generation === 0
    const lived = life && { birth: life.from, death: life.to, year: null }
    return {
      ...{ id, life, legendary, link: personPath(this.store.slug() ?? '', id) },
      face: this.face({ id, name: person.name }, this.slot()),
      name:
        isViewer && !this.store.speaksOfTheTree()
          ? texts.key('thread.you')
          : person.name.trim() || texts.key(namePlaceholderKey({ id, living })),
      years: [
        ...(lived ? [texts.say(lifespanPhrase(lived, language))] : []),
        ...(isSaidToLive({ id, living }) ? [texts.key('lineEnds.alive')] : []),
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

  protected yearOf(year: number): string {
    return yearText({ year, isEstimate: false }, this.texts.language())
  }
}
