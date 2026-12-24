import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core'
import { Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import type { GrandparentBranch } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { whenFree } from '../../core/when_free'
import {
  journeyQuery,
  readJourneyAddress,
  type JourneyChoice,
  type JourneyLook,
} from '../../domain/journey/journey_address'
import { filterKey } from '../../domain/journey/journey_filter'
import { BackButton } from '../../layouts/people/back_button'
import { grandparentChoice } from '../../layouts/people/grandparent_choice'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtSectionComponent } from '../../shared/ui/section/section.component'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { JourneyControls } from './journey_controls'
import { JourneyCountries } from './journey_countries'
import { JourneyDrawing } from './journey_drawing'
import { JourneyRiver } from './journey_river'
import { JourneyStory } from './journey_story'
import { JourneyTable } from './journey_table'
import { JourneyTexts } from './journey_texts'

/** Browsers refuse an address that changes at every step of a drag. */
const ADDRESS_DELAY_MS = 300

/**
 * The way back through the tree, one generation at a time: `/t/:slug/viaje`. Each step says
 * how many ancestors the tree knows and where they were born, and shows it on a map and on a
 * river of all the generations. The worker answers every step at once, and then only what the
 * map of one draws. What is chosen lives in the address, as numbers and codes.
 */
@Component({
  selector: 'app-journey',
  imports: [
    BackButton,
    JourneyControls,
    JourneyCountries,
    JourneyDrawing,
    JourneyRiver,
    JourneyStory,
    JourneyTable,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtIconComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtSectionComponent,
    RtSegmentedControlComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  providers: [PhraseTexts, JourneyTexts],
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
      <rt-stack gap="md">
        <app-back-button />
        <h1 rtText="display">{{ 'journey.title' | transloco }}</h1>
        @if (row(); as row) {
          <rt-segmented-control
            testId="journey.look"
            [label]="'fan.view' | transloco"
            [options]="[
              { value: 'chart', label: ('journey.chart' | transloco) },
              { value: 'table', label: ('fan.table' | transloco) },
            ]"
            [value]="choice().look"
            (valueChange)="show($event)"
          />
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
            <app-journey-controls
              [rows]="journey.rows"
              [step]="row.generation"
              (stepChange)="moveTo($event)"
              (playingChange)="isPlaying.set($event)"
            />
            @if (drawn(); as drawn) {
              <app-journey-drawing [step]="drawn" [countryCodes]="journey.countryCodes" />
            }
            <app-journey-story
              [row]="row"
              [happened]="journey.news[row.generation - 1]"
              [legendCutoffYear]="journey.legendCutoffYear"
              [drawn]="drawn()"
              [isPlaying]="isPlaying()"
            />
            <app-journey-river
              [rows]="journey.rows"
              [countryCodes]="journey.countryCodes"
              [step]="row.generation"
              [mode]="choice().river"
              (stepChange)="jumpTo($event)"
              (modeChange)="choose({ river: $event })"
            />
            <app-journey-countries
              [row]="row"
              [countryCodes]="journey.countryCodes"
              [filter]="journey.filter"
              [open]="choice().country"
              (openChange)="choose({ country: $event })"
              (follow)="followOnly($event)"
            />
          }
          @if (grandparents.options(); as options) {
            <rt-section [heading]="'journey.branch' | transloco">
              <rt-segmented-control
                testId="journey.grandparent"
                [label]="'journey.branch' | transloco"
                [options]="options"
                [value]="journey.filter.branch ?? 'all'"
                (valueChange)="throughGrandparent($event)"
              />
            </rt-section>
          }
          @if (choice().look === 'table') {
            <app-journey-table [rows]="journey.rows" />
          }
          <rt-note icon="feather" [text]="'journey.shortest' | transloco" />
          <rt-note icon="globe" [text]="'map.today' | transloco" />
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
    this.story()?.focus()
  }

  protected throughGrandparent(branch: GrandparentBranch | 'all'): void {
    if (branch !== 'all') void this.choose({ branch })
  }

  protected async clear(chip: 'branch' | 'follow'): Promise<void> {
    await this.choose(chip === 'branch' ? { branch: null } : { follow: null })
    this.story()?.focus()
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
