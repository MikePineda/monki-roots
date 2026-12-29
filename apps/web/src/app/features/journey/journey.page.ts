import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
  untracked,
  viewChild,
} from '@angular/core'
import { Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import type { GrandparentBranch } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { prefersReducedMotion } from '../../core/motion_preference'
import { TreeStore } from '../../core/tree/tree.store'
import { whenFree } from '../../core/when_free'
import { WorldMapClient } from '../../core/world/world_map.client'
import {
  journeyQuery,
  readJourneyAddress,
  type JourneyChoice,
  type JourneyLook,
} from '../../domain/journey/journey_address'
import { filterKey } from '../../domain/journey/journey_filter'
import { PageHead } from '../../layouts/page_head/page_head'
import { HowToRead } from '../../layouts/reading/how_to_read'
import { grandparentChoice } from '../../layouts/people/grandparent_choice'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtJourneyLegendComponent } from '../../shared/ui/journey/journey-legend.component'
import { RtJourneyMapComponent } from '../../shared/ui/journey/journey-map.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import {
  RtPlacePanelComponent,
  type PlaceView,
} from '../../shared/ui/place-panel/place-panel.component'
import { RtSplitComponent } from '../../shared/ui/split/split.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { JourneyControls } from './journey_controls'
import { JourneyCountries } from './journey_countries'
import { JourneyMarks } from './journey_marks'
import { JourneyOptions } from './journey_options'
import { JourneyPeople } from './journey_people'
import { JourneyRiver } from './journey_river'
import { JourneyStory } from './journey_story'
import { JourneyTable } from './journey_table'
import { JourneyTexts } from './journey_texts'

/** Browsers refuse an address that changes at every step of a drag. */
const ADDRESS_DELAY_MS = 300

/**
 * The way back through the tree, one generation at a time: `/t/:slug/lugares/viaje`. Each step says
 * who moved from where to where, how many ancestors the tree knows and where they were born, and
 * shows it on a map and on a river of all the generations. The worker answers every step at once, and then only what the
 * map of one draws. What is chosen lives in the address, as numbers and codes.
 */
@Component({
  selector: 'app-journey',
  imports: [
    PageHead,
    HowToRead,
    JourneyControls,
    JourneyCountries,
    JourneyOptions,
    JourneyPeople,
    JourneyRiver,
    JourneyStory,
    JourneyTable,
    RtButtonComponent,
    RtCardComponent,
    RtEmptyStateComponent,
    RtIconComponent,
    RtJourneyLegendComponent,
    RtJourneyMapComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtPlacePanelComponent,
    RtSplitComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  providers: [PhraseTexts, JourneyTexts, JourneyMarks],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (answer.error() || stepAnswer.error()) {
      <rt-empty-state
        data-testid="journey.failed"
        icon="circle-alert"
        [level]="1"
        [heading]="'tree.failedTitle' | transloco"
        [text]="'tree.failedText' | transloco"
      >
        <button rt-button type="button" (click)="store.restart()">
          {{ 'tree.retry' | transloco }}
        </button>
      </rt-empty-state>
    } @else if (journey(); as journey) {
      <rt-stack fill gap="sm">
        <app-page-head [heading]="'nav.mode.journey' | transloco" [options]="row() !== undefined">
          <app-journey-options
            [choice]="choice()"
            [legend]="marks()?.legend ?? []"
            [grandparents]="grandparents.options()"
            [grandparent]="journey.filter.branch ?? 'all'"
            (lookChange)="show($event)"
            (riverChange)="choose({ river: $event })"
            (grandparentChange)="throughGrandparent($event)"
          />
        </app-page-head>
        @if (row(); as row) {
          @if (chips().length > 0) {
            <rt-stack direction="row" gap="sm">
              @for (chip of chips(); track chip.id) {
                <button
                  rt-button
                  type="button"
                  variant="step"
                  [attr.data-testid]="'journey.clear.' + chip.id"
                  (click)="clear(chip.id)"
                >
                  {{ chip.text }}
                  <rt-icon name="x" [label]="'journey.clear' | transloco" />
                </button>
              }
            </rt-stack>
          }
          @if (choice().look === 'chart') {
            <rt-split kind="panel">
              <rt-stack fill gap="sm">
                @if (world.error()) {
                  <rt-note
                    icon="circle-alert"
                    data-testid="journey.worldFailed"
                    [text]="'map.worldFailed' | transloco"
                  />
                  <rt-stack direction="row">
                    <button rt-button type="button" (click)="world.reload()">
                      {{ 'tree.retry' | transloco }}
                    </button>
                  </rt-stack>
                } @else if (world.hasValue()) {
                  @if (marks(); as marks) {
                    <rt-journey-map
                      data-testid="journey.map"
                      [world]="world.value()"
                      [dots]="marks.dots"
                      [before]="marks.before"
                      [lines]="marks.lines"
                      [still]="isStill()"
                      [label]="'journey.mapLabel' | transloco"
                    >
                      <!-- The step beside the map says it again, and to whoever listens. -->
                      <rt-stack rtJourneyWords gap="none" data-testid="journey.now">
                        <span rtText="title">{{ now().who }}</span>
                        <span rtText="body">{{ now().moved }}</span>
                      </rt-stack>
                      <rt-journey-legend
                        rtJourneyLegend
                        [label]="'journey.legend' | transloco"
                        [entries]="marks.legend"
                      />
                    </rt-journey-map>
                  }
                } @else {
                  <rt-loading-state [label]="'map.loadingWorld' | transloco" />
                }
                <app-journey-controls
                  [rows]="journey.rows"
                  [step]="row.generation"
                  (stepChange)="moveTo($event)"
                  (playingChange)="isPlaying.set($event)"
                />
              </rt-stack>
              <!-- Under the map on a phone, where the drawing comes first. -->
              <app-how-to-read rtSplitSide at="page" page="journey" />
              <app-how-to-read rtSplitSide at="side" page="journey" />
              <rt-place-panel
                rtSplitSide
                data-testid="journey.side"
                [label]="'journey.panel' | transloco"
                [placeLabel]="place()?.name ?? ('map.panelTab' | transloco)"
                [listLabel]="'journey.thisStep' | transloco"
                [place]="place()"
                [nowhereHeading]="'map.nowhereTitle' | transloco"
                [nowhereText]="'journey.nowhereText' | transloco"
                [(view)]="view"
              >
                @if (place(); as place) {
                  <app-journey-people
                    rtPanelPlace
                    [filter]="journey.filter"
                    [generation]="row.generation"
                    [countryCode]="place.code"
                    [total]="place.count"
                  />
                }
                <ng-container ngProjectAs="[rtPanelActions]">
                  @if (place(); as place) {
                    @if (journey.filter.follow === null) {
                      <button
                        rt-button
                        type="button"
                        data-testid="journey.follow"
                        (click)="followOnly(place.code)"
                      >
                        {{ place.follow }}
                      </button>
                    }
                    <button
                      rt-button
                      type="button"
                      variant="step"
                      data-testid="journey.leave"
                      (click)="leavePlace()"
                    >
                      {{ 'map.leave' | transloco }}
                    </button>
                    @if (journey.filter.follow === null) {
                      <p rtText="label">{{ 'journey.followHelp' | transloco }}</p>
                    }
                  }
                </ng-container>
                <ng-container ngProjectAs="[rtPanelList]">
                  <rt-card inPanel>
                    <app-journey-story
                      [row]="row"
                      [happened]="journey.news[row.generation - 1]"
                      [legendCutoffYear]="journey.legendCutoffYear"
                      [drawn]="drawn()"
                      [isPlaying]="isPlaying()"
                    />
                  </rt-card>
                  <app-journey-countries
                    [row]="row"
                    [countryCodes]="journey.countryCodes"
                    [open]="place()?.code ?? null"
                    (openChange)="open($event)"
                  />
                  @for (remark of marks()?.remarks ?? []; track remark) {
                    <p rtText="label" data-testid="journey.remark">{{ remark }}</p>
                  }
                  <rt-note icon="feather" [text]="'journey.shortest' | transloco" />
                  <rt-note icon="globe" [text]="'map.today' | transloco" />
                </ng-container>
              </rt-place-panel>
            </rt-split>
            <app-journey-river
              [rows]="journey.rows"
              [countryCodes]="journey.countryCodes"
              [step]="row.generation"
              [mode]="choice().river"
              (stepChange)="jumpTo($event)"
            />
          } @else {
            <app-journey-table [rows]="journey.rows" />
            <rt-note icon="feather" [text]="'journey.shortest' | transloco" />
            <rt-note icon="globe" [text]="'map.today' | transloco" />
          }
        } @else {
          <rt-empty-state
            data-testid="journey.empty"
            [heading]="'journey.emptyTitle' | transloco"
            [text]="'journey.emptyText' | transloco"
          />
        }
        @if (store.staleReason(); as reason) {
          <rt-note
            icon="hourglass"
            data-testid="journey.stale"
            [text]="(reason === 'offline' ? 'tree.staleOffline' : 'tree.staleFailed') | transloco"
          />
        }
      </rt-stack>
    } @else {
      <rt-loading-state data-testid="journey.loading" [label]="'journey.loading' | transloco" />
    }
  `,
})
export default class JourneyPage {
  protected readonly store = inject(TreeStore)
  private readonly texts = inject(JourneyTexts)
  private readonly router = inject(Router)
  private readonly controls = viewChild(JourneyControls)
  private readonly story = viewChild(JourneyStory)
  private readonly panel = viewChild(RtPlacePanelComponent)
  private readonly injector = inject(Injector)

  // From the query of the address: see `journey_address.ts`. They come behind what is on screen.
  readonly step = input<unknown>()
  readonly river = input<unknown>()
  readonly look = input<unknown>()
  readonly grandparent = input<unknown>()
  readonly follow = input<unknown>()
  readonly from = input<unknown>()
  readonly country = input<unknown>()

  protected readonly choice = computed(() =>
    readJourneyAddress({
      ...{ step: this.step(), river: this.river(), look: this.look() },
      ...{ grandparent: this.grandparent(), follow: this.follow(), from: this.from() },
      country: this.country(),
    })
  )
  private readonly filter = computed(
    () => {
      const { branch, follow } = this.choice()
      return { branch, follow }
    },
    { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) }
  )

  protected readonly answer = this.store.journey(() => this.filter())
  protected readonly journey = lastValue(this.answer)

  /** The choice with the filter that the answer to it really has. */
  private readonly onScreen = computed<JourneyChoice>(() => ({
    ...this.choice(),
    ...(this.answer.hasValue() ? this.answer.value().filter : {}),
  }))

  /** Set while the step on screen is not in the address yet. */
  private addressTimer: ReturnType<typeof setTimeout> | undefined
  private readonly shownStep = linkedSignal<number, number>({
    source: () => this.choice().step,
    // The address comes behind the finger: it does not take it back.
    computation: (asked, previous) =>
      this.addressTimer === undefined ? asked : (previous?.value ?? asked),
  })
  /** One that the journey has, whatever the address says; none without known parents. */
  protected readonly row = computed(() => {
    const rows = this.journey()?.rows ?? []
    return rows.at(Math.min(this.shownStep(), rows.length) - 1)
  })
  protected readonly isPlaying = signal(false)

  private readonly wanted = computed(
    () => {
      const [filter, generation] = [this.journey()?.filter, this.row()?.generation]
      if (!filter || !generation || this.choice().look === 'table') return undefined
      return { ...filter, generation }
    },
    { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) }
  )
  private readonly asked = whenFree(this.wanted, () => this.stepAnswer.isLoading())
  protected readonly stepAnswer = this.store.journeyStep(() => this.asked())
  protected readonly drawn = lastValue(this.stepAnswer)

  private readonly worldClient = inject(WorldMapClient)
  protected readonly world = resource({ loader: () => this.worldClient.load() })
  protected readonly isStill = prefersReducedMotion()
  private readonly allMarks = inject(JourneyMarks)
  protected readonly marks = computed(() => {
    const [step, journey] = [this.drawn(), this.journey()]
    return step && journey ? this.allMarks.of(step, journey.countryCodes) : null
  })
  /** Who is on the map and what they moved, under it. */
  protected readonly now = computed(() => {
    const [row, step] = [this.row(), this.drawn()]
    if (!row) return { who: '', moved: '' }
    return {
      who: this.texts.who(row),
      // Of the step on the map, which can still be on its way.
      moved: step?.generation === row.generation ? this.texts.moved(step) : '',
    }
  })

  /** The open country, when somebody of this step was born there. */
  protected readonly place = computed(() => {
    const country = this.row()?.countries.find(
      ({ countryCode }) => countryCode === this.choice().country
    )
    if (!country) return null
    const { countryCode: code, count } = country
    return {
      ...{ code, count, name: this.texts.country(code) },
      lines: [this.texts.counted('map.births', count)],
      follow: this.texts.counted('journey.follow', count),
    }
  })
  private readonly placeCode = computed(() => this.place()?.code ?? null)
  protected readonly view = linkedSignal<string | null, PlaceView>({
    source: this.placeCode,
    computation: (code) => (code === null ? 'list' : 'place'),
  })

  private readonly reach = this.store.grandparentReach()
  protected readonly grandparents = this.grandparentOptions()

  /** What leaves somebody out, each with the way to undo it. */
  protected readonly chips = computed(() => {
    const { branch = null, follow = null } = this.journey()?.filter ?? {}
    const name = this.grandparents.options()?.find(({ value }) => value === branch)?.label
    return [
      ...(name ? [{ id: 'branch' as const, text: this.texts.key('journey.only', { name }) }] : []),
      ...(follow
        ? [
            {
              id: 'follow' as const,
              text: this.texts.key('journey.onlyFrom', {
                country: this.texts.country(follow.countryCode),
                generation: this.texts.number(follow.from),
              }),
            },
          ]
        : []),
    ]
  })

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.addressTimer))
    // A filter that leaves nobody is dropped: in the address it would come back unseen.
    effect(() => {
      const { branch, follow } = this.onScreen()
      if (filterKey({ branch, follow }) !== filterKey(this.filter())) {
        untracked(() => void this.choose({}))
      }
    })
  }

  /** Follows the finger at once; the address waits until it rests. */
  protected moveTo(step: number): void {
    clearTimeout(this.addressTimer)
    this.addressTimer = setTimeout(() => void this.choose({}), ADDRESS_DELAY_MS)
    this.shownStep.set(step)
  }

  /** From the river, by hand. */
  protected jumpTo(step: number): void {
    this.controls()?.stop()
    this.moveTo(step)
  }

  /** The controls of the other view start still. */
  protected show(look: JourneyLook): void {
    this.isPlaying.set(false)
    void this.choose({ look })
  }

  /** The button that did it goes away, so the reader is taken to what has changed. */
  protected async followOnly(countryCode: string): Promise<void> {
    this.controls()?.stop()
    const from = this.row()!.generation
    await this.choose({ follow: { countryCode, from } })
    this.focusStory()
  }

  protected throughGrandparent(branch: GrandparentBranch | 'all'): void {
    if (branch !== 'all') void this.choose({ branch })
  }

  protected async clear(chip: 'branch' | 'follow'): Promise<void> {
    await this.choose(chip === 'branch' ? { branch: null } : { follow: null })
    this.focusStory()
  }

  /** From the list, which can be far below: the reader is taken up to the persons. */
  protected async open(country: string | null): Promise<void> {
    await this.choose({ country })
    if (country === null) return
    this.view.set('place')
    this.panel()?.focusPlace()
  }

  /** The button that did it goes away with the country. */
  protected async leavePlace(): Promise<void> {
    await this.choose({ country: null })
    this.focusStory()
  }

  private focusStory(): void {
    this.view.set('list')
    afterNextRender(() => this.story()?.focus(), { injector: this.injector })
  }

  protected choose(change: Partial<JourneyChoice>): Promise<boolean> {
    const step = this.row()?.generation ?? 1
    clearTimeout(this.addressTimer)
    this.addressTimer = undefined
    return this.router.navigate([], {
      queryParams: journeyQuery({ ...this.onScreen(), step, ...change }),
      queryParamsHandling: 'merge',
      // Going back leaves the page instead of undoing the journey step by step.
      replaceUrl: true,
      scroll: 'manual',
    })
  }

  /** Without the marks of the branches: on this page a colour is a country. */
  private grandparentOptions() {
    const { options } = grandparentChoice(
      computed(() => (this.reach.hasValue() ? this.reach.value() : undefined)),
      signal(null)
    )
    return {
      options: computed(() =>
        options()?.map(({ value, label, detail, disabled }) => ({
          ...{ value: value as GrandparentBranch | 'all', label, detail, disabled },
        }))
      ),
    }
  }
}
