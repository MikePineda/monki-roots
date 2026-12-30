import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { CLOCK } from '../../core/clock'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { CardSharing } from '../../core/sharing/card_sharing'
import { TreeStore } from '../../core/tree/tree.store'
import { FACTS_PATH, treePath } from '../../domain/address/tree_path'
import { numberText } from '../../domain/number_text'
import { sentenceOfTheTree } from '../../domain/facts/fact_of_the_tree'
import { ofTheTree } from '../../domain/of_the_tree'
import { factShareCards } from '../../domain/sharing/fact_share_card'
import { numbersShareCard } from '../../domain/sharing/numbers_share_card'
import { sayCard, type ShareCard } from '../../domain/sharing/share_card'
import { calendarDay, factOfTheDay } from '../../domain/tree/fact_of_the_day'
import { factPhrase } from '../../domain/tree/fact_phrase'
import { FamilyAlbumOfViewer } from '../../layouts/album/family_album'
import { TourOffer } from '../../layouts/tour/tour_offer'
import { PageHead } from '../../layouts/page_head/page_head'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtFactCardComponent } from '../../shared/ui/fact-card/fact-card.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtSplitLastDirective } from '../../shared/ui/split/split-last.directive'
import { RtSplitComponent } from '../../shared/ui/split/split.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { CardSetButton } from './card_set_button'
import { CoverDoors } from './cover_doors'
import { coverGreeting } from './cover_greeting'
import { CoverRecords } from './cover_records'

/**
 * Inicio, the first page of an open tree: a greeting, the album of whoever looks, the doors
 * to the other destinations, three facts and the fact of the day. On a desktop the doors and
 * the facts stand beside the album, and the fact of the day under it.
 */
@Component({
  selector: 'app-cover',
  imports: [
    CardSetButton,
    CoverDoors,
    CoverRecords,
    FamilyAlbumOfViewer,
    PageHead,
    RouterLink,
    RtButtonComponent,
    RtCardComponent,
    RtEmptyStateComponent,
    RtFactCardComponent,
    RtIconComponent,
    RtListComponent,
    RtListRowComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtSplitComponent,
    RtSplitLastDirective,
    RtStackComponent,
    TourOffer,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (greeting(); as greeting) {
      <rt-split kind="column" data-testid="cover.tree">
        <app-page-head
          #head
          [heading]="greeting.title"
          [lead]="greeting.lead"
          [share]="numbersCard()"
          shareId="cover.shareNumbers"
          [options]="factCard() !== null"
        >
          @if (factCard(); as card) {
            <rt-card padding="rows">
              <ul rt-list>
                <li data-testid="cover.shareFact">
                  <button
                    rt-list-row
                    type="button"
                    kind="setting"
                    icon="share-2"
                    aria-haspopup="dialog"
                    data-testid="share.open"
                    [heading]="'cover.shareFact' | transloco"
                    (click)="head.closeOptions(); share(card)"
                  ></button>
                </li>
              </ul>
            </rt-card>
          }
          <app-card-set-button (pressed)="head.closeOptions()" />
        </app-page-head>
        @if (greeting.oneSide; as oneSide) {
          <rt-note data-testid="viewer.oneSide" [text]="oneSide" />
        }
        @if (store.staleReason(); as reason) {
          <rt-note
            icon="hourglass"
            tone="plain"
            data-testid="cover.stale"
            [text]="(reason === 'offline' ? 'tree.staleOffline' : 'tree.staleFailed') | transloco"
          />
        }
        <app-family-album data-testid="cover.album" data-tour="album" />
        <!-- After the album, which has the first screen of a phone to itself. -->
        <app-tour-offer />

        <rt-stack rtSplitSide>
          @if (summary.value(); as summary) {
            <app-cover-doors [stats]="summary.stats" />
          }
          <app-cover-records [facts]="allFacts()" />
        </rt-stack>

        <ng-template rtSplitLast>
          @if (sentence(); as sentence) {
            <rt-fact-card
              tone="warm"
              data-testid="cover.fact"
              [changes]="true"
              [heading]="'cover.factTitle' | transloco"
              [sentence]="sentence"
            >
              @if (factCount() > 1) {
                <button
                  rt-button
                  rtFactAction
                  type="button"
                  variant="text"
                  data-testid="cover.anotherFact"
                  (click)="turn.set(turn() + 1)"
                >
                  <rt-icon name="refresh-cw" />
                  {{ 'cover.anotherFact' | transloco }}
                </button>
              }
              <rt-stack direction="row">
                <a rt-button variant="text" data-testid="cover.allFacts" [routerLink]="factsLink()">
                  @if (allFacts().length > 1) {
                    {{ 'cover.allFacts' | transloco: { count: allFactsCount() } }}
                  } @else {
                    {{ 'facts.all' | transloco }}
                  }
                  <rt-icon name="chevron-right" />
                </a>
              </rt-stack>
            </rt-fact-card>
          }
        </ng-template>
      </rt-split>
    } @else if (summary.error()) {
      <rt-empty-state
        data-testid="cover.failed"
        icon="circle-alert"
        [level]="1"
        [heading]="'tree.failedTitle' | transloco"
        [text]="'tree.failedText' | transloco"
      >
        <button rt-button type="button" (click)="store.restart()">
          {{ 'tree.retry' | transloco }}
        </button>
      </rt-empty-state>
    } @else {
      <rt-loading-state data-testid="cover.loading" [label]="loading() | transloco" />
    }
  `,
})
export default class CoverPage {
  protected readonly store = inject(TreeStore)
  private readonly sharing = inject(CardSharing)
  private readonly texts = inject(PhraseTexts)
  private readonly now = inject(CLOCK)

  protected readonly summary = this.store.summary()
  protected readonly greeting = coverGreeting(this.summary)

  private readonly feed = this.store.feedFacts()
  protected readonly allFacts = computed(() => (this.feed.hasValue() ? this.feed.value() : []))
  protected readonly allFactsCount = computed(() =>
    numberText(this.allFacts().length, this.texts.language())
  )
  protected readonly factsLink = computed(
    () => `${treePath(this.store.slug() ?? '')}/${FACTS_PATH}`
  )

  /** Nobody said "it's me": the page speaks of the tree and not to whoever reads. */
  private readonly isOfTheTree = computed(() => this.store.whoLooks() === 'watching')
  protected readonly loading = computed(() =>
    this.isOfTheTree() ? ofTheTree('cover.loading') : 'cover.loading'
  )

  private readonly facts = this.store.facts()
  /** How many times "another fact" was pressed. */
  protected readonly turn = signal(0)
  protected readonly factCount = computed(() =>
    this.facts.hasValue() ? this.facts.value().length : 0
  )
  private readonly fact = computed(() =>
    this.facts.hasValue()
      ? factOfTheDay(this.facts.value(), {
          day: calendarDay(this.now()),
          version: this.store.version() ?? '',
          turn: this.turn(),
        })
      : null
  )
  protected readonly sentence = computed(() => {
    const fact = this.fact()
    if (!fact) return fact
    const said = factPhrase(fact, this.texts.language())
    return this.texts.say(this.isOfTheTree() ? sentenceOfTheTree(said) : said)
  })

  private readonly tellableNumbers = this.store.cardNumbers()
  /** What is not a count of ancestors comes from the dead alone: it can say less than the page. */
  protected readonly numbersCard = computed(() =>
    this.tellableNumbers.hasValue()
      ? numbersShareCard(this.tellableNumbers.value(), this.texts.language())
      : null
  )
  private readonly tellableFacts = this.store.cardFacts()
  private readonly factCards = computed(() =>
    this.tellableFacts.hasValue()
      ? factShareCards(this.tellableFacts.value(), this.texts.language())
      : new Map<string, ShareCard>()
  )
  /** The fact on screen as a card; `null` for one that may not leave the app. */
  protected readonly factCard = computed(() => {
    const fact = this.fact()
    return (fact && this.factCards().get(fact.kind)) ?? null
  })

  protected share(card: ShareCard): void {
    this.sharing.open(sayCard(card, (text) => this.texts.say(text)))
  }
}
