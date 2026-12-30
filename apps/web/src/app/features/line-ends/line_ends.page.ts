import { NgTemplateOutlet } from '@angular/common'
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core'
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
import { grandparentWord } from '../../domain/tree/grandparent_word'
import { speaksToYou } from '../../domain/tree/viewer_choice'
import { PageHead } from '../../layouts/page_head/page_head'
import { ChartAsTable } from '../../layouts/reading/chart_as_table'
import { HowToRead } from '../../layouts/reading/how_to_read'
import { RtBranchBarComponent } from '../../shared/ui/branch-bar/branch-bar.component'
import { isDesktopWide } from '../../shared/ui/breakpoint/desktop-width'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtSectionLabelComponent } from '../../shared/ui/section-label/section-label.component'
import { RtSplitComponent } from '../../shared/ui/split/split.component'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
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
    ChartAsTable,
    HowToRead,
    NgTemplateOutlet,
    PageHead,
    RtBranchBarComponent,
    RtCardComponent,
    RtListComponent,
    RtSectionLabelComponent,
    RtSplitComponent,
    KnownGenerationsChart,
    LineEndsSection,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtStackComponent,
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
        <app-page-head
          [heading]="'lineEnds.title' | transloco"
          [lead]="hasParents() ? sentence() : undefined"
          [share]="hasParents() ? shareable() : null"
          shareId="lineEnds.share"
          [options]="hasParents() && !desktop()"
        >
          <app-chart-as-table [(asTable)]="asTable" />
        </app-page-head>
        @if (hasParents()) {
          <!-- By whom comes first on a phone, and beside the persons on a desktop. -->
          <ng-template #through>
            <rt-stack gap="sm">
              <rt-card padding="rows" [label]="'lineEnds.byWhom' | transloco">
                <ul rt-list [attr.aria-label]="'lineEnds.filter' | transloco">
                  @if (chips().length > 1) {
                    <li>
                      <button
                        rt-branch-bar
                        type="button"
                        data-testid="lineEnds.all"
                        [name]="'lineEnds.all' | transloco"
                        [value]="allEnds()"
                        [selected]="branch() === null"
                        (click)="filter(null)"
                      ></button>
                    </li>
                  }
                  @for (tile of tiles(); track tile.slot) {
                    <li data-testid="lineEnds.tile">
                      @if (tile.known && chips().length > 1) {
                        <button
                          rt-branch-bar
                          type="button"
                          [attr.data-testid]="'lineEnds.filter.' + tile.slot"
                          [name]="tile.label"
                          [value]="tile.value"
                          [detail]="tile.detail"
                          [share]="tile.share"
                          [branch]="tile.slot"
                          [selected]="branch() === tile.branch"
                          (click)="filter(tile.branch)"
                        ></button>
                      } @else {
                        <div
                          rt-branch-bar
                          [name]="tile.label"
                          [value]="tile.value"
                          [detail]="tile.detail"
                          [share]="tile.share"
                          [branch]="tile.slot"
                        ></div>
                      }
                    </li>
                  }
                </ul>
              </rt-card>
              @if (start(); as start) {
                <rt-note icon="compass" data-testid="lineEnds.start" [text]="start" />
              }
            </rt-stack>
          </ng-template>
          <rt-split kind="panel">
            <rt-stack gap="md">
              <app-how-to-read at="page" page="lineEnds" />
              @if (!desktop()) {
                <ng-container [ngTemplateOutlet]="through" />
              }
              <rt-stack gap="sm">
                <h2 rt-section-label>{{ 'lineEnds.ends.title' | transloco }}</h2>
                <app-line-ends-section
                  list="ends"
                  [branch]="branch()"
                  [total]="totals().ends"
                  [pages]="choice().pages.ends"
                  [names]="names()"
                  (pagesChange)="open('ends', $event)"
                />
              </rt-stack>
              @if (summary.halfOpen > 0) {
                <rt-stack gap="sm">
                  <h2 rt-section-label>{{ 'lineEnds.halfOpen.title' | transloco }}</h2>
                  <app-line-ends-section
                    list="halfOpen"
                    [branch]="branch()"
                    [total]="totals().halfOpen"
                    [pages]="choice().pages.halfOpen"
                    [names]="names()"
                    (pagesChange)="open('halfOpen', $event)"
                  />
                </rt-stack>
              }
            </rt-stack>
            <rt-stack rtSplitSide gap="md">
              <app-how-to-read at="side" page="lineEnds" />
              @if (desktop()) {
                <ng-container [ngTemplateOutlet]="through" />
              }
              <app-known-generations-chart
                [generations]="summary.generations"
                [shows]="desktop() ? 'both' : asTable() ? 'table' : 'chart'"
              />
            </rt-stack>
          </rt-split>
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
  protected readonly desktop = isDesktopWide()
  protected readonly asTable = signal(false)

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
        this.grandparents().map(({ branch, givenName, gender }) => [
          branch,
          givenName || this.texts.key(`cover.grandparent.${grandparentWord(branch, gender)}`),
        ])
      ) as Record<GrandparentBranch, string>
  )

  protected readonly sentence = computed(() => {
    const ends = this.summary()?.ends ?? 0
    return this.counted(
      speaksToYou(this.store.whoLooks()) ? 'lineEnds.summary' : 'lineEnds.summaryOther',
      ends
    )
  })
  protected readonly allEnds = computed(() => this.number(this.summary()?.ends ?? 0))
  private readonly tellable = this.store.cardGenerations()
  protected readonly shareable = computed(() =>
    this.tellable.hasValue()
      ? generationsShareCard(this.tellable.value(), this.texts.language())
      : null
  )
  private readonly mostEnds = computed(() =>
    Math.max(1, ...this.grandparents().map(({ ends }) => ends))
  )
  protected readonly tiles = computed(() =>
    this.grandparents().map(({ branch, known, ends, nearestGeneration }) => {
      return {
        ...{ branch, known, slot: GRANDPARENT_SLOTS[branch] },
        share: known ? ends / this.mostEnds() : 0,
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
    this.choose({ grandparent, pages: { ends: 0, halfOpen: 0 } })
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
