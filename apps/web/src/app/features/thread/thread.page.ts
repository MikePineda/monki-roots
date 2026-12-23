import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  resource,
} from '@angular/core'
import { Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import type { GrandparentBranch, LineRanking } from '@monkiroots/shared'
import { HistoryClient } from '../../core/history/history.client'
import { LanguageService } from '../../core/i18n/language.service'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { linePeople, lineShareCard } from '../../domain/sharing/line_share_card'
import {
  readThreadAddress,
  threadQuery,
  type ThreadChoice,
} from '../../domain/thread/thread_address'
import { yearText } from '../../domain/year_text'
import { grandparentChoice } from '../../layouts/people/grandparent_choice'
import { ShareButton } from '../../layouts/sharing/share_button'
import { RtBranchMarkerComponent } from '../../shared/ui/branch/branch-marker.component'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtRankedLineComponent } from '../../shared/ui/ranked-line/ranked-line.component'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { LineThread } from './line_thread'

/** Lines offered for each grandparent. */
const LINES_PER_GRANDPARENT = 5

/**
 * "The longest thread": which grandparent goes back the farthest, and through
 * whom. What is chosen lives in the address, as positions, so a relative can
 * send the line they are looking at.
 */
@Component({
  selector: 'app-thread',
  imports: [
    LineThread,
    RtBranchMarkerComponent,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtListComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtRankedLineComponent,
    RtSegmentedControlComponent,
    RtStackComponent,
    RtTextDirective,
    ShareButton,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (reach.error() || lines.error()) {
      <rt-empty-state
        data-testid="thread.failed"
        icon="circle-alert"
        [level]="1"
        [heading]="'tree.failedTitle' | transloco"
        [text]="'tree.failedText' | transloco"
      >
        <button rt-button type="button" (click)="store.restart()">
          {{ 'tree.retry' | transloco }}
        </button>
      </rt-empty-state>
    } @else if (grandparents(); as grandparents) {
      <rt-stack gap="md">
        <h1 rtText="display">{{ 'thread.title' | transloco }}</h1>
        @if (chosen(); as chosen) {
          <rt-stack gap="sm">
            <p rtText="body" rtTextTone="secondary">{{ 'thread.question' | transloco }}</p>
            <rt-segmented-control
              testId="thread.grandparent"
              [label]="'thread.question' | transloco"
              [options]="grandparents"
              [value]="chosen.branch"
              (valueChange)="choose({ grandparent: $event, line: 0 })"
            />
          </rt-stack>
          <rt-stack gap="sm">
            <rt-segmented-control
              testId="thread.ranking"
              [label]="'thread.ranking' | transloco"
              [options]="[
                { value: 'total', label: ('thread.total' | transloco) },
                { value: 'documented', label: ('thread.documented' | transloco) },
              ]"
              [value]="choice().ranking"
              (valueChange)="choose({ ranking: $event, line: 0 })"
            />
            <p rtText="label">{{ 'thread.rankingHelp' | transloco }}</p>
          </rt-stack>
          @if (shownLine(); as line) {
            <ol rt-list data-testid="thread.lines" [attr.aria-label]="'thread.lines' | transloco">
              @for (option of options(); track option.id) {
                <li>
                  <button
                    rt-ranked-line
                    type="button"
                    [rank]="$index + 1"
                    [name]="option.name || ('thread.unnamed' | transloco)"
                    [length]="'thread.generationsShort' | transloco: { count: option.count }"
                    [reach]="
                      option.year
                        ? ('thread.until' | transloco: { year: option.year })
                        : ('thread.undated' | transloco)
                    "
                    [legendaryLabel]="
                      option.legendary ? ('thread.endsInLegend' | transloco) : undefined
                    "
                    [share]="option.share"
                    [branch]="chosen.slot"
                    [selected]="$index === lineIndex()"
                    (click)="choose({ line: $index })"
                  ></button>
                </li>
              }
            </ol>
            <rt-stack gap="none" aria-live="polite">
              <h2 rtText="title" data-testid="thread.heading">
                @if (line.persons.at(-1)?.name?.trim(); as name) {
                  {{ 'thread.heading' | transloco: { name: name } }}
                } @else {
                  {{ 'thread.headingHidden' | transloco }}
                }
              </h2>
              <rt-stack direction="row" gap="sm">
                <rt-branch-marker [slot]="chosen.slot" />
                <p rtText="label">
                  {{ generationsKey() | transloco: { name: chosen.name, count: line.generations } }}
                </p>
              </rt-stack>
            </rt-stack>
            @if (shareable(); as card) {
              <rt-stack direction="row"
                ><app-share-button data-testid="thread.share" [card]="card"
              /></rt-stack>
            }
            <app-line-thread
              [line]="line"
              [slot]="chosen.slot"
              [history]="history.hasValue() ? history.value() : []"
              [legendCutoffYear]="legendCutoffYear()"
            />
          } @else if (shownLines()) {
            <rt-note
              icon="feather"
              data-testid="thread.noLines"
              [text]="'thread.noLines' | transloco"
            />
          } @else {
            <rt-loading-state data-testid="thread.loading" [label]="'thread.loading' | transloco" />
          }
        } @else {
          <rt-empty-state
            data-testid="thread.empty"
            [heading]="'thread.emptyTitle' | transloco"
            [text]="'thread.emptyText' | transloco"
          />
        }
        @if (store.staleReason(); as reason) {
          <rt-note
            icon="hourglass"
            data-testid="thread.stale"
            [text]="(reason === 'offline' ? 'tree.staleOffline' : 'tree.staleFailed') | transloco"
          />
        }
      </rt-stack>
    } @else {
      <rt-loading-state data-testid="thread.loading" [label]="'thread.loading' | transloco" />
    }
  `,
})
export default class ThreadPage {
  protected readonly store = inject(TreeStore)
  private readonly router = inject(Router)
  private readonly language = inject(LanguageService).language
  private readonly historyClient = inject(HistoryClient)

  // From the query of the address: see `thread_address.ts`.
  readonly grandparent = input<unknown>()
  readonly ranking = input<unknown>()
  readonly line = input<unknown>()

  protected readonly choice = computed(() =>
    readThreadAddress({
      grandparent: this.grandparent(),
      ranking: this.ranking(),
      line: this.line(),
    })
  )
  private readonly chosenRanking = computed(() => this.choice().ranking)

  protected readonly reach = this.store.grandparentReach()
  protected readonly lines = this.store.longestLines(() => ({
    ranking: this.chosenRanking(),
    limit: LINES_PER_GRANDPARENT,
  }))
  /** Without it the thread is whole, only without the world around it. */
  protected readonly history = resource({
    params: () => this.language(),
    loader: ({ params }) => this.historyClient.events(params),
  })

  private readonly shownReach = lastValue(this.reach)
  protected readonly shownLines = lastValue(this.lines)

  private readonly choices = grandparentChoice(
    this.shownReach,
    computed(() => this.choice().grandparent)
  )
  protected readonly grandparents = this.choices.options
  protected readonly chosen = this.choices.chosen

  private readonly linesOfChosen = computed(() => {
    const chosen = this.chosen()
    return (chosen && this.shownLines()?.byGrandparent[chosen.branch]) ?? []
  })
  protected readonly legendCutoffYear = computed(() => this.shownLines()?.legendCutoffYear ?? 0)

  /** An address can ask for a line that is no longer there. */
  protected readonly lineIndex = computed(() => {
    const { line } = this.choice()
    return line < this.linesOfChosen().length ? line : 0
  })
  protected readonly shownLine = computed(() => this.linesOfChosen()[this.lineIndex()])

  /** The card says "your longest line", so only the first one has it. */
  private readonly longest = computed(() =>
    this.lineIndex() === 0 && this.lines.hasValue() && this.reach.hasValue()
      ? this.shownLine()
      : undefined
  )
  private readonly cast = this.store.cardCast(() => {
    const line = this.longest()
    return line && linePeople(line)
  })
  protected readonly shareable = computed(() => {
    const [line, chosen] = [this.longest(), this.chosen()]
    if (!line || !chosen || !this.cast.hasValue()) return null
    const choice = { branch: chosen.branch, ranking: this.chosenRanking() }
    return lineShareCard(line, choice, this.cast.value(), this.language())
  })

  protected readonly options = computed(() => {
    const language = this.language()
    const lines = this.linesOfChosen()
    return lines.flatMap(({ persons, generations, legendStartsAt }) => {
      const last = persons.at(-1)
      return last === undefined
        ? []
        : [
            {
              id: last.id,
              name: last.name.trim(),
              count: numberText(generations, language),
              share: generations / lines[0].generations,
              year: last.year && yearText(last.year, language),
              legendary: legendStartsAt !== null,
            },
          ]
    })
  })
  protected readonly generationsKey = computed(() =>
    pluralKey('thread.branch', this.shownLine()?.generations ?? 0, this.language())
  )

  /** Every choice names its grandparent, so the address means the same after the tree grows. */
  protected choose(
    change: Partial<{ grandparent: GrandparentBranch; ranking: LineRanking; line: number }>
  ): void {
    const choice: ThreadChoice = {
      ...this.choice(),
      grandparent: this.chosen()?.branch ?? null,
      line: this.lineIndex(),
      ...change,
    }
    void this.router.navigate([], {
      queryParams: threadQuery(choice),
      queryParamsHandling: 'merge',
      // Going back leaves the screen instead of undoing taps one by one.
      replaceUrl: true,
      scroll: 'manual',
    })
  }
}
