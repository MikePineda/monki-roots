import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import type { GrandparentBranch } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import type { LineEndList } from '../../core/tree/tree_view_models'
import {
  lineEndsQuery,
  readLineEndsAddress,
  type LineEndsChoice,
} from '../../domain/line_ends/line_ends_address'
import { easiestBranch } from '../../domain/line_ends/easiest_branch'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { generationsShareCard } from '../../domain/sharing/generations_share_card'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import { BackButton } from '../../layouts/people/back_button'
import { ShareButton } from '../../layouts/sharing/share_button'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtPersonChipComponent } from '../../shared/ui/person-chip/person-chip.component'
import { RtSectionComponent } from '../../shared/ui/section/section.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtStatGroupComponent } from '../../shared/ui/stat-tile/stat-group.component'
import { RtStatTileComponent } from '../../shared/ui/stat-tile/stat-tile.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { KnownGenerationsChart } from './known_generations_chart'
import { LineEndsSection } from './line_ends_section'

/**
 * "Where it ends": the persons whose parents nobody has recorded, and how much
 * of each generation is known. What is chosen lives in the address, as
 * positions, so coming back from a person finds the same rows.
 */
@Component({
  selector: 'app-line-ends',
  imports: [
    BackButton,
    KnownGenerationsChart,
    LineEndsSection,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtPersonChipComponent,
    RtSectionComponent,
    RtStackComponent,
    RtStatGroupComponent,
    RtStatTileComponent,
    RtTextDirective,
    ShareButton,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (answer.error()) {
      <rt-empty-state
        data-testid="lineEnds.failed"
        icon="circle-alert"
        [level]="1"
        [heading]="'tree.failedTitle' | transloco"
        [text]="'tree.failedText' | transloco"
      >
        <button rt-button type="button" (click)="store.restart()">
          {{ 'tree.retry' | transloco }}
        </button>
      </rt-empty-state>
    } @else if (summary(); as summary) {
      <rt-stack gap="md">
        <app-back-button />
        <h1 rtText="display">{{ 'lineEnds.title' | transloco }}</h1>
        @if (hasParents()) {
          <p rtText="lead" data-testid="lineEnds.summary">{{ sentence() }}</p>
          @if (shareable(); as card) {
            <rt-stack direction="row">
              <app-share-button data-testid="lineEnds.share" [card]="card" />
            </rt-stack>
          }
          <dl rt-stat-group [even]="true">
            @for (tile of tiles(); track tile.slot) {
              <div
                rt-stat-tile
                data-testid="lineEnds.tile"
                [value]="tile.value"
                [label]="tile.label"
                [detail]="tile.detail"
                [branch]="tile.slot"
              ></div>
            }
          </dl>
          @if (start(); as start) {
            <p rtText="body" data-testid="lineEnds.start">{{ start }}</p>
          }
          <rt-note icon="feather" [text]="'lineEnds.note' | transloco" />
          <rt-section [heading]="'lineEnds.generations.title' | transloco">
            <app-known-generations-chart [generations]="summary.generations" />
          </rt-section>
          <rt-section [heading]="'lineEnds.ends.title' | transloco">
            @if (chips().length > 1) {
              <rt-stack
                direction="row"
                gap="sm"
                role="group"
                [attr.aria-label]="'lineEnds.filter' | transloco"
              >
                <button
                  rt-person-chip
                  type="button"
                  data-testid="lineEnds.all"
                  [name]="'lineEnds.all' | transloco"
                  [pressed]="branch() === null"
                  (click)="filter(null)"
                ></button>
                @for (chip of chips(); track chip.slot) {
                  <button
                    rt-person-chip
                    type="button"
                    [attr.data-testid]="'lineEnds.filter.' + chip.slot"
                    [name]="chip.name"
                    [branch]="{ slot: chip.slot, name: '' }"
                    [pressed]="branch() === chip.branch"
                    (click)="filter(chip.branch)"
                  ></button>
                }
              </rt-stack>
            }
            <app-line-ends-section
              list="ends"
              [branch]="branch()"
              [total]="totals().ends"
              [pages]="choice().pages.ends"
              [names]="names()"
              (pagesChange)="open('ends', $event)"
            />
          </rt-section>
          @if (summary.halfOpen > 0) {
            <rt-section [heading]="'lineEnds.halfOpen.title' | transloco">
              <app-line-ends-section
                list="halfOpen"
                [branch]="branch()"
                [total]="totals().halfOpen"
                [pages]="choice().pages.halfOpen"
                [names]="names()"
                (pagesChange)="open('halfOpen', $event)"
              />
            </rt-section>
          }
        } @else {
          <rt-empty-state
            data-testid="lineEnds.empty"
            [heading]="'lineEnds.emptyTitle' | transloco"
            [text]="'lineEnds.emptyText' | transloco"
          />
        }
        @if (store.staleReason(); as reason) {
          <rt-note
            icon="hourglass"
            data-testid="lineEnds.stale"
            [text]="(reason === 'offline' ? 'tree.staleOffline' : 'tree.staleFailed') | transloco"
          />
        }
      </rt-stack>
    } @else {
      <rt-loading-state data-testid="lineEnds.loading" [label]="'lineEnds.loading' | transloco" />
    }
  `,
})
export default class LineEndsPage {
  protected readonly store = inject(TreeStore)
  private readonly router = inject(Router)
  private readonly texts = inject(PhraseTexts)

  // From the query of the address: see `line_ends_address.ts`.
  readonly grandparent = input<unknown>()
  readonly ends = input<unknown>()
  readonly half = input<unknown>()

  protected readonly choice = computed(() =>
    readLineEndsAddress({ grandparent: this.grandparent(), ends: this.ends(), half: this.half() })
  )

  protected readonly answer = this.store.lineEnds()
  protected readonly summary = lastValue(this.answer)

  private readonly grandparents = computed(() => this.summary()?.grandparents ?? [])
  /**
   * Somebody is known above the viewer. Not "a parent is": whoever the tree does not have
   * may know nobody of their parents' generation here, and has ancestors further up.
   */
  protected readonly hasParents = computed(
    () => this.summary()?.generations.some(({ known }) => known > 0) ?? false
  )

  /** By their relation when nobody recorded who they are, or the server hides it. */
  protected readonly names = computed(
    () =>
      Object.fromEntries(
        this.grandparents().map(({ branch, givenName }) => [
          branch,
          givenName || this.texts.key(`cover.grandparent.${branch}`),
        ])
      ) as Record<GrandparentBranch, string>
  )

  protected readonly sentence = computed(() => {
    const ends = this.summary()?.ends ?? 0
    return this.counted('lineEnds.summary', ends)
  })
  private readonly tellable = this.store.cardGenerations()
  protected readonly shareable = computed(() =>
    this.tellable.hasValue()
      ? generationsShareCard(this.tellable.value(), this.texts.language())
      : null
  )
  protected readonly tiles = computed(() =>
    this.grandparents().map(({ branch, known, ends, nearestGeneration }) => {
      return {
        slot: GRANDPARENT_SLOTS[branch],
        value: known ? this.number(ends) : this.texts.key('lineEnds.tile.unknown'),
        label: this.names()[branch],
        detail: !known
          ? this.texts.key('lineEnds.tile.unknownDetail')
          : nearestGeneration === null
            ? this.texts.key('lineEnds.tile.none')
            : this.counted('lineEnds.tile.ends', ends, {
                generation: this.number(nearestGeneration),
              }),
      }
    })
  )
  /** Where research pays off soonest; silent when there is nothing to compare. */
  protected readonly start = computed(() => {
    const easiest = easiestBranch(this.grandparents())
    return (
      easiest &&
      this.counted('lineEnds.start', easiest.ends, {
        name: this.names()[easiest.branch],
        generation: this.number(easiest.nearestGeneration),
      })
    )
  })
  protected readonly chips = computed(() =>
    this.grandparents()
      .filter(({ known }) => known)
      .map(({ branch }) => ({
        branch,
        slot: GRANDPARENT_SLOTS[branch],
        name: this.names()[branch],
      }))
  )

  /** An address can name a grandparent that this viewer does not have. */
  protected readonly branch = computed(() => {
    const { grandparent } = this.choice()
    return this.chips().some(({ branch }) => branch === grandparent) ? grandparent : null
  })
  protected readonly totals = computed((): Record<LineEndList, number> => {
    const branch = this.branch()
    const { ends, halfOpen } = (branch === null
      ? this.summary()
      : this.grandparents().find((one) => one.branch === branch)) ?? { ends: 0, halfOpen: 0 }
    return { ends, halfOpen }
  })

  protected filter(grandparent: GrandparentBranch | null): void {
    this.choose({ grandparent, pages: { ends: 1, halfOpen: 1 } })
  }

  protected open(list: LineEndList, pages: number): void {
    const { grandparent, pages: before } = this.choice()
    this.choose({ grandparent, pages: { ...before, [list]: pages } })
  }

  private choose(choice: LineEndsChoice): void {
    void this.router.navigate([], {
      queryParams: lineEndsQuery(choice),
      queryParamsHandling: 'merge',
      // Going back leaves the page instead of undoing taps one by one.
      replaceUrl: true,
      scroll: 'manual',
    })
  }

  private counted(key: string, count: number, params: Record<string, string> = {}): string {
    return this.texts.key(pluralKey(key, count, this.texts.language()), {
      count: this.number(count),
      ...params,
    })
  }

  private number(value: number): string {
    return numberText(value, this.texts.language())
  }
}
