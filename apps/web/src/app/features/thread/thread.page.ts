import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  resource,
  type Resource,
  type Signal,
} from '@angular/core'
import { Router } from '@angular/router'
import { TranslocoPipe, TranslocoService, translateObjectSignal } from '@jsverse/transloco'
import type { GrandparentBranch, LineRanking } from '@monkiroots/shared'
import { HistoryClient } from '../../core/history/history.client'
import { LanguageService } from '../../core/i18n/language.service'
import { TreeStore } from '../../core/tree/tree.store'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import {
  readThreadAddress,
  threadQuery,
  type ThreadChoice,
} from '../../domain/thread/thread_address'
import { GRANDPARENT_SLOTS, GRANDPARENTS } from '../../domain/tree/grandparent_slot'
import { yearText } from '../../domain/year_text'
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
  private readonly transloco = inject(TranslocoService)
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

  private readonly relations = translateObjectSignal('cover.grandparent')

  /** All four, always: one nobody knows is named by the relation and cannot be chosen. */
  protected readonly grandparents = computed(() => {
    // Read first: it changes when the texts of another language are ready.
    const relations = this.relations()
    const reach = this.shownReach()
    return (
      reach &&
      GRANDPARENTS.map((branch) => {
        const known = reach.find((grandparent) => grandparent.branch === branch)
        return {
          value: branch,
          label: known?.givenName || String(relations[branch]),
          branch: GRANDPARENT_SLOTS[branch],
          detail: known
            ? this.transloco.translate('thread.generationsShort', {
                count: numberText(known.generations, this.language()),
              })
            : this.transloco.translate('thread.unknown'),
          disabled: known === undefined,
        }
      })
    )
  })

  /** The one in the address, else the one who reaches farthest; `null` when none is known. */
  protected readonly chosen = computed(() => {
    const reach = this.shownReach() ?? []
    const farthest = Math.max(...reach.map(({ generations }) => generations))
    const known =
      reach.find(({ branch }) => branch === this.choice().grandparent) ??
      reach.find(({ generations }) => generations === farthest)
    if (known === undefined) return null
    const { branch, givenName } = known
    return {
      branch,
      slot: GRANDPARENT_SLOTS[branch],
      name: givenName || String(this.relations()[branch]),
    }
  })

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
    })
  }
}

/** Keeps the last answer on screen while the next one is on its way. */
function lastValue<T>(answer: Resource<T | undefined>): Signal<T | undefined> {
  return linkedSignal<T | undefined, T | undefined>({
    source: () => (answer.hasValue() ? answer.value() : undefined),
    computation: (value, previous) => value ?? previous?.value,
  })
}
