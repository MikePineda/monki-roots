import {
  ChangeDetectionStrategy,
  Component,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { NavigationEnd, Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { EntryText, entryTextState } from '../../core/navigation/entry_text'
import { TreeStore } from '../../core/tree/tree.store'
import {
  readSurnamesAddress,
  surnamesQuery,
  type SurnamesChoice,
} from '../../domain/surnames/surnames_address'
import {
  readSurnamesEntry,
  surnamesEntryText,
  type SurnamesEntry,
} from '../../domain/surnames/surnames_entry'
import { surnamesShareCard } from '../../domain/sharing/surnames_share_card'
import { speaksToYou } from '../../domain/tree/viewer_choice'
import { ChartAsTable } from '../../layouts/reading/chart_as_table'
import { HowToRead } from '../../layouts/reading/how_to_read'
import { isDesktopWide } from '../../shared/ui/breakpoint/desktop-width'
import { RtSplitComponent } from '../../shared/ui/split/split.component'
import { SurnameCarriersPanel } from './surname_carriers_panel'
import { SurnameSide } from './surname_side'
import { PageHead } from '../../layouts/page_head/page_head'
import { settledText } from '../../layouts/search/settled_text'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { SurnameGenerationsSection } from './surname_generations_section'
import { SurnameOrderSection } from './surname_order_section'
import { SurnameRankingSection } from './surname_ranking_section'
import { SurnameTexts } from './surname_texts'
import { SurnameThreadsSection } from './surname_threads_section'

/** Marks the navigations of the page itself. */
const CHOICE = 'surnames.choice'

/** The tabs of "Apellidos": what each one is called, and what its reading card says. */
const MODES = {
  yours: { title: 'surnames.title', reading: 'surnames' },
  reach: { title: 'surnames.threads.title', reading: 'surnameReach' },
  common: { title: 'surnames.ranking.title', reading: 'commonSurnames' },
  generations: { title: 'surnames.generations.title', reading: 'surnameGenerations' },
} as const
type SurnamesMode = keyof typeof MODES

/**
 * "Surnames", one tab at a time: the eight that families recite, how far back each one goes,
 * every surname of the ancestors and how many there are in each generation. Numbers are
 * chosen in the address; what is typed and which surname is open stay beside it, in the entry
 * of the history. On a desktop the chosen surname stands beside the list.
 */
@Component({
  selector: 'app-surnames',
  imports: [
    ChartAsTable,
    HowToRead,
    PageHead,
    RtSplitComponent,
    SurnameCarriersPanel,
    SurnameSide,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtStackComponent,
    SurnameGenerationsSection,
    SurnameOrderSection,
    SurnameRankingSection,
    SurnameThreadsSection,
    TranslocoPipe,
  ],
  providers: [PhraseTexts, SurnameTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (hasFailed()) {
      <rt-empty-state
        data-testid="surnames.failed"
        icon="circle-alert"
        [level]="1"
        [heading]="'tree.failedTitle' | transloco"
        [text]="'tree.failedText' | transloco"
      >
        <button rt-button type="button" (click)="store.restart()">
          {{ 'tree.retry' | transloco }}
        </button>
      </rt-empty-state>
    } @else if (answers(); as answers) {
      <rt-stack gap="md">
        <app-page-head
          shareId="surnames.share"
          [heading]="MODES[mode()].title | transloco"
          [lead]="answers.generations.length > 0 ? lead() : undefined"
          [share]="answers.generations.length > 0 ? shareable() : null"
          [options]="mode() === 'generations' && !desktop()"
        >
          @if (mode() === 'generations') {
            <app-chart-as-table
              [asTable]="choice().look === 'table'"
              (asTableChange)="choose({ look: $event ? 'table' : 'chart' })"
            />
          }
        </app-page-head>
        @if (answers.generations.length > 0) {
          <rt-split kind="panel">
            <rt-stack gap="md">
              <app-how-to-read at="page" [page]="MODES[mode()].reading" />
              @switch (mode()) {
                @case ('yours') {
                  <app-surname-order-section
                    [order]="answers.order"
                    [level]="choice().level"
                    [selected]="beside()"
                    (selectedChange)="chosen.set($event)"
                    (levelChange)="choose({ level: $event })"
                  />
                }
                @case ('reach') {
                  <app-surname-threads-section [threads]="answers.threads" />
                }
                @case ('common') {
                  <app-surname-ranking-section
                    [ranking]="answers.ranking"
                    [(typed)]="typed"
                    [pages]="choice().pages"
                    [selected]="desktop() ? (beside() ?? '') : selected()"
                    [people]="choice().people"
                    [panelInside]="!desktop()"
                    (pagesChange)="choose({ pages: $event })"
                    (peopleChange)="choose({ people: $event })"
                    (choose)="toggle($event)"
                  />
                }
                @case ('generations') {
                  <app-surname-generations-section
                    [generations]="answers.generations"
                    [look]="choice().look"
                  />
                }
              }
            </rt-stack>
            <rt-stack rtSplitSide gap="md">
              <app-how-to-read at="side" [page]="MODES[mode()].reading" />
              @if (desktop() && beside(); as key) {
                @if (mode() === 'yours') {
                  <app-surname-side [key]="key" [order]="answers.order" />
                } @else if (mode() === 'common') {
                  <app-surname-carriers-panel
                    [key]="key"
                    [closes]="false"
                    [pages]="choice().people"
                    (pagesChange)="choose({ people: $event })"
                  />
                }
              }
            </rt-stack>
          </rt-split>
        } @else {
          <rt-empty-state
            data-testid="surnames.empty"
            [heading]="'surnames.emptyTitle' | transloco"
            [text]="'surnames.emptyText' | transloco"
          />
        }
        @if (store.staleReason(); as reason) {
          <rt-note
            icon="hourglass"
            data-testid="surnames.stale"
            [text]="(reason === 'offline' ? 'tree.staleOffline' : 'tree.staleFailed') | transloco"
          />
        }
      </rt-stack>
    } @else {
      <rt-loading-state data-testid="surnames.loading" [label]="'surnames.loading' | transloco" />
    }
  `,
})
export default class SurnamesPage {
  protected readonly store = inject(TreeStore)
  private readonly router = inject(Router)
  private readonly entry = inject(EntryText)
  private readonly texts = inject(PhraseTexts)

  protected readonly MODES = MODES
  protected readonly desktop = isDesktopWide()
  /** The tab of this page, from its route. */
  readonly mode = input<SurnamesMode>('yours')
  // From the query of the address: see `surnames_address.ts`.
  readonly count = input<unknown>()
  readonly pages = input<unknown>()
  readonly people = input<unknown>()
  readonly look = input<unknown>()

  protected readonly choice = computed(() =>
    readSurnamesAddress({
      ...{ count: this.count(), pages: this.pages() },
      ...{ people: this.people(), look: this.look() },
    })
  )

  /** What was here when this entry of the history was left, or what a link looks for. */
  private readonly restored = signal(readSurnamesEntry(this.entry.read()))
  protected readonly typed = signal(this.restored().text)
  private readonly asked = settledText(this.typed, () => this.restored().text)
  /** The key of the open surname, closed by another search. */
  protected readonly selected = linkedSignal<{ asked: string; restored: SurnamesEntry }, string>({
    source: () => ({ asked: this.asked(), restored: this.restored() }),
    computation: ({ restored }, previous) =>
      previous?.source.restored === restored ? '' : restored.selected,
  })
  private readonly entryText = computed(() =>
    surnamesEntryText({ text: this.asked(), selected: this.selected() })
  )

  private readonly order = this.store.surnameOrder(() => this.choice().level)
  private readonly threads = this.store.surnameThreads()
  private readonly ranking = this.store.surnameRanking(() => ({
    text: this.asked() || null,
    page: 0,
  }))
  private readonly generations = this.store.surnameGenerations()
  private readonly lastOrder = lastValue(this.order)
  private readonly lastThreads = lastValue(this.threads)
  private readonly lastRanking = lastValue(this.ranking)
  private readonly lastGenerations = lastValue(this.generations)

  protected readonly hasFailed = computed(() =>
    [this.order, this.threads, this.ranking, this.generations].some(
      (answer) => answer.error() !== undefined
    )
  )
  /** All at once, so that nothing moves under the finger. */
  protected readonly answers = computed(() => {
    const [order, threads] = [this.lastOrder(), this.lastThreads()]
    const [ranking, generations] = [this.lastRanking(), this.lastGenerations()]
    return order && threads && ranking && generations && { order, threads, ranking, generations }
  })

  protected readonly lead = computed(() =>
    this.texts.key(
      `surnames.lead.${this.mode()}.${speaksToYou(this.store.whoLooks()) ? 'yours' : 'other'}`
    )
  )
  /** The one of the viewer's own that somebody chose, on a desktop. */
  protected readonly chosen = signal<string | null>(null)
  /** Whom the side tells of on a desktop: the chosen surname, or the first of the list. */
  protected readonly beside = computed(() => {
    const answers = this.answers()
    if (!answers || !this.desktop()) return null
    if (this.mode() === 'common')
      return this.selected() || (answers.ranking.rows.at(0)?.key ?? null)
    const keys = answers.order.surnames.flatMap(({ key }) => key ?? [])
    const chosen = this.chosen()
    return chosen !== null && keys.includes(chosen) ? chosen : (keys.at(0) ?? null)
  })

  private readonly tellable = this.store.cardSurnames(
    () => this.lastOrder()?.level ?? this.choice().level
  )
  /** Of the dead alone. Nothing while the next list is on its way: never the one before. */
  protected readonly shareable = computed(() => {
    if (this.choice().level !== this.lastOrder()?.level) return null
    const surnames = this.tellable.hasValue() ? this.tellable.value() : null
    return surnames ? surnamesShareCard(surnames, this.texts.language()) : null
  })

  private readonly section = viewChild(SurnameRankingSection)

  constructor() {
    effect(() => this.entry.write(this.entryText()))

    // Going to another entry, back to this page or from "Más", keeps the component.
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationEnd && !this.isOwnNavigation()) this.restore()
    })

    let last = { asked: this.restored().text, restored: this.restored() }
    effect(() => {
      const now = { asked: this.asked(), restored: this.restored() }
      const isSearch = now.asked !== last.asked && now.restored === last.restored
      last = now
      if (isSearch) untracked(() => this.choose({ pages: 1, people: 1 }))
    })

    // A link that looks for a surname leads to what was found.
    let isLookingFor =
      this.restored().text !== '' && this.router.currentNavigation()?.trigger === 'imperative'
    afterRenderEffect(() => {
      const section = this.section()
      if (!isLookingFor || section === undefined) return
      isLookingFor = false
      section.focus()
    })
  }

  private restore(): void {
    const entry = readSurnamesEntry(this.entry.read())
    this.restored.set(entry)
    this.typed.set(entry.text)
  }

  /** A choice, which stays in the entry: what was typed meanwhile is newer than its state. */
  private isOwnNavigation(): boolean {
    const navigation = this.router.currentNavigation() ?? this.router.lastSuccessfulNavigation()
    return navigation?.extras.info === CHOICE
  }

  /** Opens a surname, or closes the open one. */
  protected toggle(key: string): void {
    this.selected.update((open) => (open === key && !this.desktop() ? '' : key))
    this.choose({ people: 1 })
  }

  protected choose(change: Partial<SurnamesChoice>): void {
    const before = this.choice()
    const choice = { ...before, ...change }
    if (JSON.stringify(choice) === JSON.stringify(before)) return
    void this.router.navigate([], {
      queryParams: surnamesQuery(choice),
      queryParamsHandling: 'merge',
      // Going back leaves the page instead of undoing taps one by one.
      replaceUrl: true,
      scroll: 'manual',
      // A navigation starts with an empty state, and this one stays in the same entry.
      state: entryTextState(this.entryText()),
      info: CHOICE,
    })
  }
}
