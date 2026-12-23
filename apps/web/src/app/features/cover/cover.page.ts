import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core'
import type { GrandparentBranch } from '@monkiroots/shared'
import { TranslocoPipe, translateObjectSignal } from '@jsverse/transloco'
import { CLOCK } from '../../core/clock'
import { LanguageService } from '../../core/i18n/language.service'
import { TreeStore } from '../../core/tree/tree.store'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { calendarDay, factOfTheDay } from '../../domain/tree/fact_of_the_day'
import { factPhrase } from '../../domain/tree/fact_phrase'
import { yearText } from '../../domain/year_text'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import type { BranchSlot } from '../../shared/ui/branch/branch'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtPanelComponent } from '../../shared/ui/panel/panel.component'
import { RtRiverComponent } from '../../shared/ui/river/river.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtStatGroupComponent } from '../../shared/ui/stat-tile/stat-group.component'
import { RtStatTileComponent } from '../../shared/ui/stat-tile/stat-tile.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

const SLOTS: Record<GrandparentBranch, BranchSlot> = {
  fathersFather: 1,
  fathersMother: 2,
  mothersFather: 3,
  mothersMother: 4,
}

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
    RtButtonComponent,
    RtEmptyStateComponent,
    RtIconComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtPanelComponent,
    RtRiverComponent,
    RtStackComponent,
    RtStatGroupComponent,
    RtStatTileComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (summary.hasValue()) {
      <rt-stack gap="md">
        <rt-stack gap="none">
          <p rtText="label" data-testid="cover.tree">{{ summary.value().treeName }}</p>
          <h1 rtText="display">{{ 'cover.title' | transloco }}</h1>
          <p rtText="label" data-testid="cover.viewer">
            @if (summary.value().viewer.name.trim(); as name) {
              {{ 'cover.viewer' | transloco: { name: name } }}
            } @else {
              {{ 'cover.hiddenViewer' | transloco }}
            }
          </p>
        </rt-stack>
        @if (branches().length > 0) {
          <rt-river
            data-testid="cover.river"
            [label]="'cover.river' | transloco"
            [mouthLabel]="'cover.you' | transloco"
            [branches]="branches()"
          />
        }
        @if (tiles().length > 0) {
          <dl rt-stat-group>
            @for (tile of tiles(); track tile.id) {
              <div
                rt-stat-tile
                [size]="tile.id === 'ancestors' ? 'hero' : 'normal'"
                [attr.data-testid]="'cover.' + tile.id"
                [value]="tile.value"
                [label]="tile.label | transloco"
              ></div>
            }
          </dl>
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
            <p rtText="lead" aria-live="polite">{{ fact.key | transloco: fact.params }}</p>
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

  private readonly grandparents = computed(() => (this.reach.hasValue() ? this.reach.value() : []))
  private readonly longestReach = computed(() =>
    Math.max(1, ...this.grandparents().map(({ generations }) => generations))
  )
  private readonly relations = translateObjectSignal('cover.grandparent')
  /** Named by the relation when the server hides who the grandparent is. */
  protected readonly branches = computed(() =>
    this.grandparents().map(({ branch, givenName, generations }) => ({
      slot: SLOTS[branch],
      name: givenName || String(this.relations()[branch]),
      reach: generations / this.longestReach(),
    }))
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
    return fact && factPhrase(fact, this.language())
  })
}
