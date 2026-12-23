import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  linkedSignal,
  resource,
  viewChild,
} from '@angular/core'
import { Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import type { GrandparentBranch } from '@monkiroots/shared'
import { HistoryClient } from '../../core/history/history.client'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import type { TimelinePeriod } from '../../core/tree/tree_view_models'
import { whenFree } from '../../core/when_free'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { lifeBlocks } from '../../domain/timeline/life_blocks'
import { middleYear } from '../../domain/timeline/periods'
import { startingYear, withinRange } from '../../domain/timeline/starting_year'
import { timelineShareCard } from '../../domain/sharing/timeline_share_card'
import {
  readTimelineAddress,
  timelineQuery,
  type TimelineChoice,
} from '../../domain/timeline/timeline_address'
import { yearText } from '../../domain/year_text'
import { BackButton } from '../../layouts/people/back_button'
import { grandparentChoice } from '../../layouts/people/grandparent_choice'
import { ShareButton } from '../../layouts/sharing/share_button'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtSectionComponent } from '../../shared/ui/section/section.component'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { AliveSection } from './alive_section'
import { EventsNear } from './events_near'
import { LifeLineChart } from './life_line_chart'
import { PeriodsChart } from './periods_chart'
import { YearChooser } from './year_chooser'
import { YearCount } from './year_count'
import { YearJumps } from './year_jumps'

/** Browsers refuse an address that changes at every step of a drag. */
const ADDRESS_DELAY_MS = 300

/**
 * The ancestors in time: who was alive in a year, how many there were in each
 * period, and one line life by life. What is chosen lives in the address, as
 * numbers. The year follows the finger; the worker gets one question at a
 * time, and the address the year where the finger rests.
 */
@Component({
  selector: 'app-timeline',
  imports: [
    AliveSection,
    BackButton,
    EventsNear,
    LifeLineChart,
    PeriodsChart,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtSectionComponent,
    RtSegmentedControlComponent,
    RtStackComponent,
    RtTextDirective,
    ShareButton,
    TranslocoPipe,
    YearChooser,
    YearCount,
    YearJumps,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (failed()) {
      <rt-empty-state
        data-testid="timeline.failed"
        icon="circle-alert"
        [level]="1"
        [heading]="'tree.failedTitle' | transloco"
        [text]="'tree.failedText' | transloco"
      >
        <button rt-button type="button" (click)="store.restart()">
          {{ 'tree.retry' | transloco }}
        </button>
      </rt-empty-state>
    } @else if (summary() && grandparents()) {
      <rt-stack gap="md">
        <app-back-button />
        <h1 rtText="display">{{ 'timeline.title' | transloco }}</h1>
        @if (range(); as range) {
          <rt-section [heading]="'timeline.who' | transloco">
            <app-year-chooser
              [year]="shownYear()"
              [since]="range.from"
              [until]="range.to"
              (yearChange)="moveTo($event)"
            />
            @if (alive(); as alive) {
              <app-year-count [answer]="alive" [grandparents]="known()" [names]="names()" />
              @if (shareable(); as card) {
                <rt-stack direction="row">
                  <app-share-button data-testid="timeline.share" [card]="card" />
                </rt-stack>
              }
              <app-year-jumps
                [since]="range.from"
                [until]="range.to"
                [history]="events()"
                (yearChange)="jumpTo($event)"
              />
              <app-events-near [year]="alive.year" [history]="events()" />
              @if (alive.total > 0) {
                <app-alive-section
                  [answer]="alive"
                  [pages]="openPages()"
                  [names]="names()"
                  (pagesChange)="choose({ pages: $event })"
                />
              }
            } @else {
              <rt-loading-state [label]="'timeline.loading' | transloco" />
            }
            <rt-note icon="feather" [text]="'timeline.estimates' | transloco" />
            @if (undated(); as undated) {
              <rt-note icon="file-question-mark" data-testid="timeline.undated" [text]="undated" />
            }
          </rt-section>
          <rt-section [heading]="'timeline.periods.title' | transloco">
            <p rtText="body" rtTextTone="secondary">{{ 'timeline.periods.help' | transloco }}</p>
            <app-periods-chart
              [periods]="summary()!.periods"
              [periodYears]="summary()!.periodYears"
              [year]="shownYear()"
              [grandparents]="known()"
              [names]="names()"
              (choose)="visit($event)"
            />
            <rt-stack direction="row">
              <button
                rt-button
                type="button"
                data-testid="timeline.toYear"
                (click)="count()?.focus()"
              >
                {{ 'timeline.periods.see' | transloco: { year: yearInWords() } }}
              </button>
            </rt-stack>
          </rt-section>
          @if (chosen(); as chosen) {
            <rt-section [heading]="'timeline.line.title' | transloco">
              <p rtText="body" rtTextTone="secondary">{{ 'timeline.line.help' | transloco }}</p>
              <rt-segmented-control
                testId="timeline.grandparent"
                [label]="'thread.question' | transloco"
                [options]="grandparents()!"
                [value]="chosen.branch"
                (valueChange)="choose({ grandparent: $event, wholeLine: false })"
              />
              @if (line(); as line) {
                <app-life-line-chart
                  [persons]="line.persons"
                  [stretches]="shownStretches()"
                  [slot]="lineSlot()"
                  [year]="shownYear()"
                  [untilYear]="range.to"
                />
                @if (stretches().length > 1) {
                  <rt-stack direction="row">
                    <button
                      rt-button
                      type="button"
                      data-testid="timeline.wholeLine"
                      (click)="choose({ wholeLine: !choice().wholeLine })"
                    >
                      {{ wholeLineLabel() }}
                    </button>
                  </rt-stack>
                }
                @if (line.total > line.persons.length) {
                  <p rtText="label" data-testid="timeline.lineCut">{{ lineCut() }}</p>
                }
              } @else {
                <rt-loading-state [label]="'timeline.loading' | transloco" />
              }
            </rt-section>
          }
        } @else {
          <rt-empty-state
            data-testid="timeline.empty"
            [heading]="'timeline.emptyTitle' | transloco"
            [text]="'timeline.emptyText' | transloco"
          />
        }
        @if (store.staleReason(); as reason) {
          <rt-note
            icon="hourglass"
            data-testid="timeline.stale"
            [text]="(reason === 'offline' ? 'tree.staleOffline' : 'tree.staleFailed') | transloco"
          />
        }
      </rt-stack>
    } @else {
      <rt-loading-state data-testid="timeline.loading" [label]="'timeline.loading' | transloco" />
    }
  `,
})
export default class TimelinePage {
  protected readonly store = inject(TreeStore)
  private readonly router = inject(Router)
  private readonly texts = inject(PhraseTexts)
  private readonly historyClient = inject(HistoryClient)

  // From the query of the address: see `timeline_address.ts`. They come behind what is on screen.
  readonly year = input<unknown>()
  readonly pages = input<unknown>()
  readonly grandparent = input<unknown>()
  readonly whole = input<unknown>()

  protected readonly count = viewChild(YearCount)

  protected readonly choice = computed(() =>
    readTimelineAddress({
      year: this.year(),
      pages: this.pages(),
      grandparent: this.grandparent(),
      whole: this.whole(),
    })
  )

  private readonly timeline = this.store.timeline()
  protected readonly summary = lastValue(this.timeline)
  protected readonly range = computed(() => this.summary()?.range ?? null)

  /** Set while the year on screen is not in the address yet. */
  private addressTimer: ReturnType<typeof setTimeout> | undefined
  /** What the address says, or where the timeline opens. */
  private readonly addressYear = computed(() => {
    const range = this.range()
    if (range === null) return null
    const { from, to } = { from: range.from.year, to: range.to }
    return withinRange(this.choice().year ?? startingYear({ from, to }), { from, to })
  })
  private readonly chosenYear = linkedSignal<number | null, number | null>({
    source: this.addressYear,
    // The address comes behind the finger: it does not take it back.
    computation: (asked, previous) =>
      this.addressTimer === undefined ? asked : (previous?.value ?? asked),
  })
  protected readonly shownYear = computed(() => this.chosenYear() ?? 1)
  protected readonly openPages = computed(() =>
    this.chosenYear() === this.addressYear() ? this.choice().pages : 1
  )

  private readonly askedYear = whenFree(this.chosenYear, () => this.aliveAnswer.isLoading())
  private readonly aliveAnswer = this.store.aliveInYear(() => {
    const year = this.askedYear()
    return year === null ? undefined : { year, page: 0 }
  })
  protected readonly alive = lastValue(this.aliveAnswer)

  private readonly tellableYear = whenFree(this.chosenYear, () => this.tellable.isLoading())
  private readonly tellable = this.store.cardTimeline(() => this.tellableYear() ?? undefined)
  private readonly lastTellable = lastValue(this.tellable)
  /**
   * Of the dead alone. The one before stays while the year moves, so that nothing under
   * it jumps; a press in between sends the year it says.
   */
  protected readonly shareable = computed(() => {
    const timeline = this.lastTellable()
    return timeline ? timelineShareCard(timeline, this.texts.language()) : null
  })

  /** Without it the page is whole, only without the world around it. */
  private readonly history = resource({
    params: () => this.texts.language(),
    loader: ({ params }) => this.historyClient.events(params),
  })
  private readonly lastEvents = lastValue(this.history)
  protected readonly events = computed(() => this.lastEvents() ?? [])

  private readonly reach = this.store.grandparentReach()
  private readonly choices = grandparentChoice(
    lastValue(this.reach),
    computed(() => this.choice().grandparent)
  )
  protected readonly grandparents = this.choices.options
  protected readonly chosen = this.choices.chosen
  protected readonly known = computed(() =>
    (this.grandparents() ?? []).filter(({ disabled }) => !disabled).map(({ value }) => value)
  )
  protected readonly names = computed(
    () =>
      Object.fromEntries(
        (this.grandparents() ?? []).map(({ value, label }) => [value, label])
      ) as Record<GrandparentBranch, string>
  )

  private readonly lineAnswer = this.store.lifeLine(() => this.chosen()?.branch)
  protected readonly line = lastValue(this.lineAnswer)
  /** The colour changes with the line, not before it. */
  protected readonly lineSlot = linkedSignal<
    { isReady: boolean; slot: 1 | 2 | 3 | 4 },
    1 | 2 | 3 | 4
  >({
    source: () => ({ isReady: this.lineAnswer.hasValue(), slot: this.chosen()?.slot ?? 1 }),
    computation: ({ isReady, slot }, previous) => (isReady ? slot : (previous?.value ?? slot)),
  })
  protected readonly stretches = computed(() => {
    const until = this.range()?.to
    return until === undefined ? [] : lifeBlocks(this.line()?.persons ?? [], until)
  })
  /** The nearest one, until somebody asks for the whole line. */
  protected readonly shownStretches = computed(() =>
    this.choice().wholeLine ? this.stretches() : this.stretches().slice(0, 1)
  )

  protected readonly failed = computed(() =>
    [this.timeline, this.aliveAnswer, this.reach, this.lineAnswer].some((one) => one.error())
  )

  protected readonly yearInWords = computed(() =>
    yearText({ year: this.shownYear(), isEstimate: false }, this.texts.language())
  )
  protected readonly undated = computed(() => {
    const undated = this.summary()?.undated ?? 0
    return undated === 0
      ? null
      : this.texts.key(pluralKey('timeline.undated', undated, this.texts.language()), {
          count: this.number(undated),
        })
  })
  protected readonly wholeLineLabel = computed(() =>
    this.choice().wholeLine
      ? this.texts.key('timeline.line.nearest')
      : this.texts.key('timeline.line.whole', {
          count: this.number(this.line()?.persons.length ?? 0),
        })
  )
  protected readonly lineCut = computed(() =>
    this.texts.key('timeline.line.cut', {
      count: this.number(this.line()?.persons.length ?? 0),
      total: this.number(this.line()?.total ?? 0),
    })
  )

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.addressTimer))
  }

  /** Follows the finger at once; the address waits until it rests. */
  protected moveTo(year: number): void {
    clearTimeout(this.addressTimer)
    this.addressTimer = setTimeout(() => this.choose({}), ADDRESS_DELAY_MS)
    this.chosenYear.set(year)
  }

  /** From below the count: the reader is taken up to it. */
  protected jumpTo(year: number): void {
    this.chosenYear.set(year)
    this.choose({})
    this.count()?.focus()
  }

  protected visit(period: TimelinePeriod): void {
    const range = this.range()
    if (range === null) return
    this.chosenYear.set(middleYear(period, { from: range.from.year, to: range.to }))
    this.choose({})
  }

  protected choose(change: Partial<TimelineChoice>): void {
    const choice = {
      ...this.choice(),
      year: this.chosenYear(),
      pages: this.openPages(),
      ...change,
    }
    clearTimeout(this.addressTimer)
    this.addressTimer = undefined
    void this.router.navigate([], {
      queryParams: timelineQuery(choice),
      queryParamsHandling: 'merge',
      // Going back leaves the page instead of undoing the slider step by step.
      replaceUrl: true,
      scroll: 'manual',
    })
  }

  private number(value: number): string {
    return numberText(value, this.texts.language())
  }
}
