import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import type { GrandparentBranch } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import type { AliveView } from '../../core/tree/tree_view_models'
import { personPath } from '../../domain/address/person_path'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { lifespanPhrase } from '../../domain/thread/lifespan_phrase'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import type { BranchRef } from '../../shared/ui/branch/branch'
import { lifeAxis } from '../../domain/timeline/life_axis'
import { yearText } from '../../domain/year_text'
import { rowFace } from '../../layouts/people/row_face'
import { isDesktopWide } from '../../shared/ui/breakpoint/desktop-width'
import { RtLifeBarsComponent, type LifeBar } from '../../shared/ui/life-bars/life-bars.component'
import { RtPersonRowComponent } from '../../shared/ui/person-row/person-row.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { namePlaceholderKey } from '../../domain/tree/name_placeholder'

/**
 * Some of those who were alive in a year: how old they were, and what they are to the
 * viewer. Rows on a phone; on a desktop their lives on one axis, with a rule at the year.
 */
@Component({
  selector: 'app-alive-rows',
  imports: [RouterLink, RtLifeBarsComponent, RtListComponent, RtPersonRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (desktop()) {
      <rt-life-bars
        rowId="timeline.alive"
        [heading]="label()"
        [headed]="false"
        [bars]="bars()"
        [marks]="marks()"
        [rule]="axis()?.at(year()) ?? null"
        [ruleLabel]="yearOf(year())"
      />
    } @else {
      <ul rt-list [continues]="continues()" [attr.aria-label]="label()">
        @for (row of shown(); track row.id) {
          <li>
            <a
              rt-person-row
              data-testid="timeline.alive"
              [routerLink]="row.link"
              [name]="row.name"
              [face]="row.face"
              [detail]="row.detail"
              [remark]="row.note"
              [branch]="row.branch"
              [legendary]="row.legendary"
            ></a>
          </li>
        }
      </ul>
    }
  `,
})
export class AliveRows {
  private readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)
  private readonly face = rowFace()
  protected readonly desktop = isDesktopWide()

  readonly rows = input.required<readonly AliveView[]>()
  readonly label = input.required<string>()
  /** How each grandparent is called on this page. */
  readonly names = input.required<Record<GrandparentBranch, string>>()
  readonly continues = input(false)
  readonly year = input.required<number>()
  /** The last year of the timeline: a life without an end reaches it. */
  readonly until = input.required<number>()

  protected readonly shown = computed(() => this.rows().map((row) => this.row(row)))

  protected readonly axis = computed(() =>
    lifeAxis(
      this.rows().map(({ life }) => life),
      this.until()
    )
  )
  protected readonly marks = computed(() =>
    (this.axis()?.marks ?? []).map(({ at, year }) => ({ at, label: this.yearOf(year) }))
  )
  protected readonly bars = computed((): LifeBar[] => {
    const axis = this.axis()
    return this.rows().map((person) => {
      const { id, name, detail, face, link, legendary } = this.row(person)
      const { from, to } = person.life
      return {
        ...{ id, name, face, link, legendary },
        detail: legendary ? `${detail} · ${this.texts.key('person.legendary')}` : detail,
        branch: person.branch && GRANDPARENT_SLOTS[person.branch],
        life: axis && {
          start: axis.at(from.year) ?? 0,
          end: axis.at(to?.year ?? this.until()) ?? 1,
          startIsEstimate: from.isEstimate,
          endIsEstimate: to?.isEstimate ?? false,
        },
      }
    })
  })

  protected yearOf(year: number): string {
    return yearText({ year, isEstimate: false }, this.texts.language())
  }

  private row(row: AliveView) {
    const { texts } = this
    const language = texts.language()
    const { id, living, life, age, branch, legendary } = row
    const years = texts.key(pluralKey('timeline.age', age.years, language), {
      count: numberText(age.years, language),
    })
    return {
      id,
      name: row.name.trim() || texts.key(namePlaceholderKey({ id, living })),
      face: this.face({ id, name: row.name }, branch ? GRANDPARENT_SLOTS[branch] : undefined),
      detail: [
        texts.key('timeline.had', {
          age: age.isEstimate ? texts.key('timeline.about', { age: years }) : years,
        }),
        texts.key('timeline.kinship', { kinship: row.kinship[language] }),
      ].join(' · '),
      note: [
        texts.say(lifespanPhrase({ birth: life.from, death: life.to, year: null }, language)),
        texts.key('thread.atGeneration', { generation: numberText(row.generation, language) }),
        ...(legendary ? [texts.key('person.legendary')] : []),
      ].join(' · '),
      branch: branch
        ? ({ slot: GRANDPARENT_SLOTS[branch], name: this.names()[branch] } satisfies BranchRef)
        : undefined,
      legendary,
      link: personPath(this.store.slug() ?? '', id),
    }
  }
}
