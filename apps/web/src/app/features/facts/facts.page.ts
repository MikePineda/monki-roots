import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import type { FeedFact } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { entryTextState } from '../../core/navigation/entry_text'
import { TreeStore } from '../../core/tree/tree.store'
import { factCards } from '../../domain/facts/fact_card'
import { factPeople } from '../../domain/sharing/fact_people'
import { factShareCard } from '../../domain/sharing/fact_share_card'
import type { ShareCard } from '../../domain/sharing/share_card'
import { BackButton } from '../../layouts/people/back_button'
import { ShareButton } from '../../layouts/sharing/share_button'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtFactCardComponent } from '../../shared/ui/fact-card/fact-card.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTableComponent } from '../../shared/ui/table/table.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

/**
 * "Curious facts": everything the tree can tell about the viewer's ancestors,
 * one sentence each, with a link to the page that explains it.
 */
@Component({
  selector: 'app-facts',
  imports: [
    BackButton,
    RouterLink,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtFactCardComponent,
    RtListRowComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtStackComponent,
    RtTableComponent,
    RtTextDirective,
    ShareButton,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (facts.error()) {
      <rt-empty-state
        data-testid="facts.failed"
        icon="circle-alert"
        [level]="1"
        [heading]="'tree.failedTitle' | transloco"
        [text]="'tree.failedText' | transloco"
      >
        <button rt-button type="button" (click)="store.restart()">
          {{ 'tree.retry' | transloco }}
        </button>
      </rt-empty-state>
    } @else if (cards(); as cards) {
      <rt-stack gap="md">
        <app-back-button />
        <h1 rtText="display">{{ 'facts.title' | transloco }}</h1>
        @if (cards.length === 0) {
          <rt-empty-state
            data-testid="facts.empty"
            [heading]="'facts.emptyTitle' | transloco"
            [text]="'facts.emptyText' | transloco"
          />
        } @else {
          <p rtText="body" rtTextTone="secondary">{{ 'facts.intro' | transloco }}</p>
          <rt-stack gap="lg">
            @for (card of cards; track card.kind) {
              <rt-fact-card
                data-testid="facts.card"
                [attr.data-kind]="card.kind"
                [heading]="card.title"
                [figure]="card.figure"
                [sentence]="card.sentence"
              >
                <app-share-button rtFactAction [card]="shareable().get(card.kind) ?? null" />
                @if (card.table; as table) {
                  <table rt-table [attr.aria-label]="table.label">
                    <thead>
                      <tr>
                        @for (column of table.columns; track $index) {
                          <th scope="col">{{ column }}</th>
                        }
                      </tr>
                    </thead>
                    <tbody>
                      @for (row of table.rows; track row[0]) {
                        <tr>
                          @for (cell of row; track $index) {
                            @if ($first) {
                              <th scope="row">{{ cell }}</th>
                            } @else {
                              <td>{{ cell }}</td>
                            }
                          }
                        </tr>
                      }
                    </tbody>
                  </table>
                }
                <a
                  rt-list-row
                  data-testid="facts.link"
                  [routerLink]="card.link.path"
                  [queryParams]="card.link.query"
                  [state]="card.link.state"
                  [heading]="card.link.label"
                ></a>
              </rt-fact-card>
            }
          </rt-stack>
        }
        @if (store.staleReason(); as reason) {
          <rt-note
            icon="hourglass"
            data-testid="facts.stale"
            [text]="(reason === 'offline' ? 'tree.staleOffline' : 'tree.staleFailed') | transloco"
          />
        }
      </rt-stack>
    } @else {
      <rt-loading-state data-testid="facts.loading" [label]="'facts.loading' | transloco" />
    }
  `,
})
export default class FactsPage {
  protected readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)

  protected readonly facts = this.store.feedFacts()
  private readonly shown = lastValue(this.facts)

  private readonly cast = this.store.cardCast(() =>
    this.shown()
      ?.flatMap(factPeople)
      .map(({ id }) => id)
  )
  /** By kind. A fact that would tell of somebody living is missing: it has no button. */
  protected readonly shareable = computed(() => {
    // Only while both speak of the same viewer.
    if (!this.facts.hasValue() || !this.cast.hasValue()) return new Map<string, ShareCard>()
    const cast = this.cast.value()
    const language = this.texts.language()
    return new Map(
      this.facts
        .value()
        .map((fact) => [fact.kind, factShareCard(fact, cast, language)] as const)
        .filter((entry): entry is [FeedFact['kind'], ShareCard] => entry[1] !== null)
    )
  })

  protected readonly cards = computed(() => {
    const facts = this.shown()
    if (facts === undefined) return undefined
    const { texts } = this
    return factCards(facts, this.store.slug() ?? '', texts.language()).map(
      ({ kind, title, figure, sentence, table, destination }) => ({
        kind,
        title: texts.key(title),
        figure: figure && texts.say(figure),
        sentence: texts.say(sentence),
        table: table && {
          label: texts.key(table.label),
          columns: table.columns.map((column) => texts.key(column)),
          rows: table.rows,
        },
        link: {
          label: texts.say(destination.label),
          path: destination.path,
          query: destination.query,
          state: destination.searchText ? entryTextState(destination.searchText) : undefined,
        },
      })
    )
  })
}
