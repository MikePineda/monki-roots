import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import type { SurnameRanking } from '../../core/tree/tree_view_models'
import { centuryText } from '../../domain/century'
import { countryName } from '../../domain/fan/country_name'
import type { RankedSurname } from '../../domain/surnames/surname_ranking'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtRankedBarComponent } from '../../shared/ui/ranked-bar/ranked-bar.component'
import { SurnameCarriersPanel } from './surname_carriers_panel'
import { SurnameTexts } from './surname_texts'

/** One page of the ranking, which it asks the worker for. The open surname has its persons under it. */
@Component({
  selector: 'app-surname-ranking-part',
  imports: [
    RtButtonComponent,
    RtListComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtRankedBarComponent,
    SurnameCarriersPanel,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (answer.error()) {
      <rt-note icon="circle-alert" [text]="'surnames.partFailed' | transloco" />
      <button rt-button type="button" (click)="store.restart()">
        {{ 'tree.retry' | transloco }}
      </button>
    } @else if (rows(); as rows) {
      <ol rt-list [continues]="page() > 0" [attr.aria-label]="label()">
        @for (row of rows; track row.key) {
          <li>
            <button
              rt-ranked-bar
              type="button"
              data-testid="surnames.ranked"
              [name]="row.surname"
              [value]="row.value"
              [share]="row.share"
              [note]="row.note"
              [selected]="row.key === selected()"
              (click)="choose.emit(row.key)"
            ></button>
            @if (panelInside() && row.key === selected()) {
              <app-surname-carriers-panel
                [key]="row.key"
                [pages]="people()"
                (pagesChange)="peopleChange.emit($event)"
                (dismiss)="choose.emit(row.key)"
              />
            }
          </li>
        }
      </ol>
    } @else {
      <rt-loading-state [label]="'surnames.loading' | transloco" />
    }
  `,
})
export class SurnameRankingPart {
  protected readonly store = inject(TreeStore)
  private readonly texts = inject(SurnameTexts)

  /** `null` for all of them. */
  readonly text = input.required<string | null>()
  /** From 0. */
  readonly page = input.required<number>()
  readonly label = input.required<string>()
  /** The key of the open surname; empty when none is. */
  readonly selected = input.required<string>()
  /** How many pages of its persons are open. */
  readonly people = input.required<number>()
  readonly peopleChange = output<number>()
  /** A surname to open, or to close when it is the open one. */
  readonly choose = output<string>()
  readonly panelInside = input(true)

  protected readonly answer = this.store.surnameRanking(() => ({
    text: this.text(),
    page: this.page(),
  }))
  private readonly shown = lastValue(this.answer)
  protected readonly rows = computed(() => {
    const ranking = this.shown()
    return ranking?.rows.map((row) => this.row(row, ranking))
  })

  private row(row: RankedSurname, { most }: SurnameRanking) {
    const { texts } = this
    const language = texts.phrases.language()
    const { surname, key, ancestors, nearestBranches, centuries, countryCode, longestThread } = row
    const generation = texts.number(row.nearestGeneration)
    const names = nearestBranches.map((branch) => texts.grandparent(branch))
    return {
      ...{ surname, key, value: texts.number(ancestors), share: ancestors / Math.max(1, most) },
      note: [
        names.length === 0
          ? texts.key('surnames.ranking.nearest', { generation })
          : texts.key('surnames.ranking.nearestThrough', { generation, names: names.join(', ') }),
        centuries === null
          ? texts.key('surnames.ranking.undated')
          : centuries.from === centuries.to
            ? texts.key('surnames.ranking.century', {
                century: centuryText(centuries.from, language),
              })
            : texts.key('surnames.ranking.centuries', {
                from: centuryText(centuries.from, language),
                to: centuryText(centuries.to, language),
              }),
        ...(countryCode === null ? [] : [countryName(countryCode, language)]),
        // One is only the person of the row.
        ...(longestThread > 1 ? [texts.counted('surnames.ranking.thread', longestThread)] : []),
      ].join(' · '),
    }
  }
}
