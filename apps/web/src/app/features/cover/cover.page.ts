import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe, translateObjectSignal } from '@jsverse/transloco'
import { CLOCK } from '../../core/clock'
import { LanguageService } from '../../core/i18n/language.service'
import { TreeStore } from '../../core/tree/tree.store'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { calendarDay, factOfTheDay } from '../../domain/tree/fact_of_the_day'
import { factPerson } from '../../domain/tree/fact_person'
import { factPhrase } from '../../domain/tree/fact_phrase'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import { factShareCards } from '../../domain/sharing/fact_share_card'
import { numbersShareCard } from '../../domain/sharing/numbers_share_card'
import type { ShareCard } from '../../domain/sharing/share_card'
import { personPath } from '../../domain/address/person_path'
import {
  FACTS_PATH,
  JOURNEY_PATH,
  MAP_PATH,
  STAR_CHART_PATH,
  SURNAMES_PATH,
  treePath,
} from '../../domain/address/tree_path'
import { yearText } from '../../domain/year_text'
import { ShareButton } from '../../layouts/sharing/share_button'
import { OneSideNote } from '../../layouts/people/one_side_note'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtPanelComponent } from '../../shared/ui/panel/panel.component'
import { RtPersonChipComponent } from '../../shared/ui/person-chip/person-chip.component'
import { RtRiverComponent } from '../../shared/ui/river/river.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtStatGroupComponent } from '../../shared/ui/stat-tile/stat-group.component'
import { RtStatLinkComponent } from '../../shared/ui/stat-tile/stat-link.component'
import { RtStatTileComponent } from '../../shared/ui/stat-tile/stat-tile.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { CardSetButton } from './card_set_button'
import { branchWord } from '../../domain/tree/branch_words'

interface Tile {
  id: string
  value: string
  /** Key of its label. */
  label: string
}

/** "Your tree in numbers": the first page of an open tree. */
@Component({
  selector: 'app-cover',
  imports: [
    CardSetButton,
    OneSideNote,
    RouterLink,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtIconComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtPanelComponent,
    RtPersonChipComponent,
    RtRiverComponent,
    RtStackComponent,
    RtStatGroupComponent,
    RtStatLinkComponent,
    RtStatTileComponent,
    RtTextDirective,
    ShareButton,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (summary.hasValue()) {
      <rt-stack gap="md">
        <rt-stack gap="none">
          <p rtText="label" data-testid="cover.tree">{{ summary.value().treeName }}</p>
          <h1 rtText="display">{{ 'cover.title' | transloco }}</h1>
          <!-- Somebody else is named by the notice of the layout. -->
          @if (!store.isSeenAsSomeoneElse()) {
            <p rtText="label" data-testid="cover.viewer">
              @if (summary.value().viewer.name.trim(); as name) {
                {{ 'cover.viewer' | transloco: { name: name } }}
              } @else {
                {{ 'cover.hiddenViewer' | transloco }}
              }
            </p>
          }
        </rt-stack>
        @if (branches().length > 0) {
          <rt-river
            data-testid="cover.river"
            [label]="'cover.river' | transloco"
            [mouthLabel]="'cover.you' | transloco"
            [branches]="branches()"
          />
        }
        <app-one-side-note />
        @if (tiles().length > 0) {
          <dl rt-stat-group>
            @for (tile of tiles(); track tile.id) {
              <div
                rt-stat-tile
                [size]="tile.id === 'ancestors' ? 'hero' : 'normal'"
                [attr.data-testid]="'cover.' + tile.id"
                [value]="tile.value"
                [label]="tile.label | transloco"
              >
                @if (tile.id === 'generations') {
                  <a rt-stat-link data-testid="cover.seeSky" [routerLink]="skyLink()">{{
                    'cover.seeSky' | transloco
                  }}</a>
                } @else if (tile.id === 'countries') {
                  <a rt-stat-link data-testid="cover.map" [routerLink]="mapLink()">{{
                    'cover.seeMap' | transloco
                  }}</a>
                } @else if (tile.id === 'surnames') {
                  <a rt-stat-link data-testid="cover.seeSurnames" [routerLink]="surnamesLink()">{{
                    'cover.seeSurnames' | transloco
                  }}</a>
                }
              </div>
            }
          </dl>
          <rt-stack direction="row">
            <a rt-button data-testid="cover.seeJourney" [routerLink]="journeyLink()">
              {{ 'cover.seeJourney' | transloco }}
            </a>
          </rt-stack>
          <rt-stack direction="row">
            <app-share-button data-testid="cover.shareNumbers" [card]="numbersCard()" />
            <app-card-set-button />
          </rt-stack>
        }
        @if (fact(); as fact) {
          <rt-panel data-testid="cover.fact" [heading]="'cover.factTitle' | transloco">
            @if (factCount() > 1) {
              <button
                rt-button
                rtPanelAction
                type="button"
                variant="text"
                data-testid="cover.anotherFact"
                (click)="turn.set(turn() + 1)"
              >
                <rt-icon name="refresh-cw" />
                {{ 'cover.anotherFact' | transloco }}
              </button>
            }
            <rt-stack gap="sm">
              <p rtText="lead" aria-live="polite">{{ fact.key | transloco: fact.params }}</p>
              @if (fact.person; as person) {
                <rt-stack direction="row"
                  ><a
                    rt-person-chip
                    data-testid="cover.factPerson"
                    [routerLink]="person.link"
                    [name]="person.name"
                  ></a
                ></rt-stack>
              }
              <rt-stack direction="row">
                <a rt-button variant="text" data-testid="cover.allFacts" [routerLink]="factsLink()">
                  {{ 'facts.all' | transloco }}
                </a>
                <app-share-button data-testid="cover.shareFact" [card]="fact.card" />
              </rt-stack>
            </rt-stack>
          </rt-panel>
        }
        @switch (store.staleReason()) {
          @case ('offline') {
            <rt-note
              icon="hourglass"
              data-testid="cover.stale"
              [text]="'tree.staleOffline' | transloco"
            />
          }
          @case ('failed') {
            <rt-note
              icon="hourglass"
              data-testid="cover.stale"
              [text]="'tree.staleFailed' | transloco"
            />
          }
        }
      </rt-stack>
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
      <rt-loading-state data-testid="cover.loading" [label]="'cover.loading' | transloco" />
    }
  `,
})
export default class CoverPage {
  protected readonly store = inject(TreeStore)
  private readonly language = inject(LanguageService).language
  private readonly now = inject(CLOCK)

  protected readonly summary = this.store.summary()
  private readonly facts = this.store.facts()
  private readonly reach = this.store.grandparentReach()

  /** How many times "another fact" was pressed. */
  protected readonly turn = signal(0)

  /** The number first, then what the tree has data for: a tile never says zero. */
  protected readonly tiles = computed<Tile[]>(() => {
    if (!this.summary.hasValue()) return []
    const { stats, earliestYear } = this.summary.value()
    const language = this.language()
    const count = (id: string, value: number): Tile[] =>
      value === 0
        ? []
        : [
            {
              id,
              value: numberText(value, language),
              label: pluralKey(`cover.${id}`, value, language),
            },
          ]
    return [
      ...count('ancestors', stats.distinctAncestors),
      ...count('generations', stats.deepestGeneration),
      ...(earliestYear
        ? [{ id: 'oldest', value: yearText(earliestYear, language), label: 'cover.oldest' }]
        : []),
      ...count('countries', stats.distinctBirthCountries),
      ...count('surnames', stats.distinctSurnames),
    ]
  })

  private readonly tellableNumbers = this.store.cardNumbers()
  /** What is not a count of ancestors comes from the dead alone: it can say less than the page. */
  protected readonly numbersCard = computed(() =>
    this.tellableNumbers.hasValue()
      ? numbersShareCard(this.tellableNumbers.value(), this.language())
      : null
  )
  private readonly tellableFacts = this.store.cardFacts()
  private readonly factCards = computed(() =>
    this.tellableFacts.hasValue()
      ? factShareCards(this.tellableFacts.value(), this.language(), this.store.viewerSides())
      : new Map<string, ShareCard>()
  )

  private readonly grandparents = computed(() => (this.reach.hasValue() ? this.reach.value() : []))
  private readonly longestReach = computed(() =>
    Math.max(1, ...this.grandparents().map(({ generations }) => generations))
  )
  private readonly relations = translateObjectSignal('cover.grandparent')
  /** Named by the relation when the server hides who the grandparent is. */
  protected readonly branches = computed(() =>
    this.grandparents().map(({ branch, givenName, generations }) => ({
      slot: GRANDPARENT_SLOTS[branch],
      name: givenName || String(this.relations()[branchWord(branch, this.store.viewerSides())]),
      reach: generations / this.longestReach(),
    }))
  )

  protected readonly factsLink = computed(
    () => `${treePath(this.store.slug() ?? '')}/${FACTS_PATH}`
  )
  protected readonly mapLink = computed(() => `${treePath(this.store.slug() ?? '')}/${MAP_PATH}`)
  protected readonly surnamesLink = computed(
    () => `${treePath(this.store.slug() ?? '')}/${SURNAMES_PATH}`
  )
  protected readonly skyLink = computed(
    () => `${treePath(this.store.slug() ?? '')}/${STAR_CHART_PATH}`
  )
  protected readonly journeyLink = computed(
    () => `${treePath(this.store.slug() ?? '')}/${JOURNEY_PATH}`
  )
  protected readonly factCount = computed(() =>
    this.facts.hasValue() ? this.facts.value().length : 0
  )
  protected readonly fact = computed(() => {
    if (!this.facts.hasValue()) return null
    const fact = factOfTheDay(this.facts.value(), {
      day: calendarDay(this.now()),
      version: this.store.version() ?? '',
      turn: this.turn(),
    })
    if (fact === null) return null
    const person = factPerson(fact)
    const link = person && personPath(this.store.slug() ?? '', person.id)
    return {
      ...factPhrase(fact, this.language(), this.store.viewerSides()),
      person: person && link && { name: person.name, link },
      card: this.factCards().get(fact.kind) ?? null,
    }
  })
}
