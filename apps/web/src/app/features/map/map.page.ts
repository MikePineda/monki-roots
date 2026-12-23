import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core'
import { Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import type { OriginsPeriod } from '../../core/tree/tree_view_models'
import { whenFree } from '../../core/when_free'
import { centuryText } from '../../domain/century'
import { nineInTenBirths } from '../../domain/origins/first_view'
import { bornInAll, isGuess } from '../../domain/origins/origin_counts'
import {
  originsQuery,
  readOriginsAddress,
  type OriginsChoice,
  type OriginsLook,
} from '../../domain/origins/origins_address'
import { periodOf } from '../../domain/origins/origins_period'
import { originsShareCard } from '../../domain/sharing/origins_share_card'
import { BackButton } from '../../layouts/people/back_button'
import { ShareButton } from '../../layouts/sharing/share_button'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtFanDockComponent } from '../../shared/ui/fan/fan-dock.component'
import { RtFanPanelComponent } from '../../shared/ui/fan/fan-panel.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtSectionComponent } from '../../shared/ui/section/section.component'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { BirthsSection } from './births_section'
import { CenturyChooser } from './century_chooser'
import { CountryRanking } from './country_ranking'
import { CountryTexts } from './country_texts'
import { DRAWN_MOVES, OriginsDrawing } from './origins_drawing'
import { OriginsTables } from './origins_tables'

/** Browsers refuse an address that changes at every step of a drag. */
const ADDRESS_DELAY_MS = 300

/**
 * Where the ancestors were born: a map shaded by country, a slider over the
 * centuries, the moves from the country of a parent to the one of a child, and all
 * of it as a list and as tables. The worker counts every century at once, so the
 * slider asks it for nothing. What is chosen lives in the address, as numbers and codes.
 */
@Component({
  selector: 'app-map',
  imports: [
    BackButton,
    BirthsSection,
    CenturyChooser,
    CountryRanking,
    OriginsDrawing,
    OriginsTables,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtFanDockComponent,
    RtFanPanelComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtSectionComponent,
    RtSegmentedControlComponent,
    RtStackComponent,
    RtTextDirective,
    ShareButton,
    TranslocoPipe,
  ],
  providers: [PhraseTexts, CountryTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (origins.error() || firstBirths.error()) {
      <rt-empty-state
        data-testid="map.failedTree"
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
        <h1 rtText="display">{{ 'map.title' | transloco }}</h1>
        @if (summary.whole.countries.length > 0) {
          <p
            #count
            rtText="lead"
            tabindex="-1"
            data-testid="map.count"
            [attr.aria-live]="isPlaying() ? 'off' : 'polite'"
          >
            {{ sentence() }}
          </p>
          <rt-stack direction="row">
            <app-share-button data-testid="map.share" [card]="shareable()" />
          </rt-stack>
          <rt-segmented-control
            testId="map.look"
            [label]="'fan.view' | transloco"
            [options]="looks()"
            [value]="choice().look"
            (valueChange)="show($event)"
          />
          @if (choice().look === 'chart') {
            <rt-segmented-control
              testId="map.layer"
              [label]="'map.layerLabel' | transloco"
              [options]="layers()"
              [value]="choice().layer"
              (valueChange)="choose({ layer: $event })"
            />
            @if (choice().layer === 'moves') {
              <p rtText="body" data-testid="map.largestMove">{{ largestMove() }}</p>
            }
            <rt-stack gap="md">
              <app-origins-drawing
                [period]="period()!"
                [frame]="frame()"
                [subject]="subject()"
                [viewerCountry]="summary.viewerCountry"
                [layer]="choice().layer"
                [selected]="selected()"
                (choose)="select($event)"
              />
              <app-century-chooser
                [summary]="summary"
                [century]="chosenCentury()"
                (centuryChange)="moveTo($event)"
                (playingChange)="isPlaying.set($event)"
              />
              @if (choice().layer === 'moves' && hiddenMoves()) {
                <rt-stack direction="row">
                  <button
                    rt-button
                    type="button"
                    data-testid="map.allMoves"
                    (click)="show('table')"
                  >
                    {{ hiddenMoves() }}
                  </button>
                </rt-stack>
              }
              @if (selected(); as code) {
                <rt-fan-dock>
                  <rt-fan-panel
                    data-testid="map.panel"
                    [label]="'map.selected' | transloco"
                    [name]="countryTexts.name(code)"
                    [lines]="panelLines()"
                    [closeLabel]="'more.dismiss' | transloco"
                    (dismiss)="dismiss()"
                  >
                    @if (selectedOrigins()) {
                      <button
                        rt-button
                        type="button"
                        data-testid="map.seePeople"
                        (click)="births()?.focus()"
                      >
                        {{ 'map.seePeople' | transloco }}
                      </button>
                    }
                  </rt-fan-panel>
                </rt-fan-dock>
              }
            </rt-stack>
            @if (shownBirths(); as answer) {
              <app-births-section
                [answer]="answer"
                [pages]="choice().pages"
                (pagesChange)="choose({ pages: $event })"
              />
            }
            <rt-section [heading]="'map.ranking' | transloco">
              <app-country-ranking
                [countries]="period()!.countries"
                [selected]="selected()"
                [whole]="choice().wholeList"
                (choose)="selectFromList($event)"
                (wholeChange)="choose({ wholeList: $event })"
              />
            </rt-section>
          } @else {
            <app-century-chooser
              [summary]="summary"
              [century]="chosenCentury()"
              (centuryChange)="moveTo($event)"
              (playingChange)="isPlaying.set($event)"
            />
            <app-origins-tables [period]="period()!" />
          }
          @for (note of notes(); track note) {
            <rt-note icon="file-question-mark" data-testid="map.note" [text]="note" />
          }
          <rt-note icon="feather" [text]="'map.today' | transloco" />
        } @else {
          <rt-empty-state
            data-testid="map.empty"
            [heading]="'map.emptyTitle' | transloco"
            [text]="'map.emptyText' | transloco"
          />
        }
        @if (store.staleReason(); as reason) {
          <rt-note
            icon="hourglass"
            data-testid="map.stale"
            [text]="(reason === 'offline' ? 'tree.staleOffline' : 'tree.staleFailed') | transloco"
          />
        }
      </rt-stack>
    } @else {
      <rt-loading-state data-testid="map.loading" [label]="'map.loading' | transloco" />
    }
  `,
})
export default class MapPage {
  protected readonly store = inject(TreeStore)
  protected readonly countryTexts = inject(CountryTexts)
  private readonly texts = inject(PhraseTexts)
  private readonly router = inject(Router)

  // From the query of the address: see `origins_address.ts`. They come behind what is on screen.
  readonly century = input<unknown>()
  readonly country = input<unknown>()
  readonly pages = input<unknown>()
  readonly layer = input<unknown>()
  readonly look = input<unknown>()
  readonly all = input<unknown>()

  protected readonly births = viewChild(BirthsSection)
  private readonly drawing = viewChild(OriginsDrawing)
  private readonly count = viewChild<ElementRef<HTMLElement>>('count')

  protected readonly choice = computed(() =>
    readOriginsAddress({
      ...{ century: this.century(), country: this.country(), pages: this.pages() },
      ...{ layer: this.layer(), look: this.look(), all: this.all() },
    })
  )

  protected readonly origins = this.store.origins()
  protected readonly summary = lastValue(this.origins)

  /** Set while the century on screen is not in the address yet. */
  private addressTimer: ReturnType<typeof setTimeout> | undefined
  private readonly shownCentury = linkedSignal<number | null, number | null>({
    source: () => this.choice().century,
    // The address comes behind the finger: it does not take it back.
    computation: (asked, previous) =>
      this.addressTimer === undefined ? asked : (previous?.value ?? null),
  })
  protected readonly period = computed(() => {
    const summary = this.summary()
    return summary && periodOf(summary, this.shownCentury())
  })
  /** One that the tree has, whatever the address says. */
  protected readonly chosenCentury = computed(() => this.period()?.century ?? null)
  protected readonly isPlaying = signal(false)

  private readonly known = computed(
    () => this.summary()?.whole.countries.map(({ countryCode }) => countryCode) ?? []
  )
  /**
   * What the frame button shows of the chosen century: where nine in ten were born or,
   * for the moves, the countries that the lines join.
   */
  protected readonly frame = computed(() => {
    const [summary, period] = [this.summary(), this.period()]
    if (!summary || !period) return []
    const { countries, moves } = period.countries.length > 0 ? period : summary.whole
    return this.choice().layer === 'births' || moves.length === 0
      ? nineInTenBirths(countries)
      : moves.slice(0, DRAWN_MOVES).flatMap(({ from, to }) => [from, to])
  })
  private readonly layerShown = computed(() => this.choice().layer)
  protected readonly subject = computed(() => ({
    summary: this.summary(),
    layer: this.layerShown(),
  }))
  /** One with ancestors in some century: it stays selected where it has none. */
  protected readonly selected = computed(() => {
    const { country } = this.choice()
    return country !== null && this.known().includes(country) ? country : null
  })
  protected readonly selectedOrigins = computed(() =>
    this.period()?.countries.find(({ countryCode }) => countryCode === this.selected())
  )

  private readonly wanted = computed(
    () => {
      const countryCode = this.selected()
      return countryCode === null ? null : { countryCode, century: this.chosenCentury() }
    },
    {
      equal: (a, b) => a?.countryCode === b?.countryCode && a?.century === b?.century,
    }
  )
  private readonly asked = whenFree(this.wanted, () => this.firstBirths.isLoading())
  protected readonly firstBirths = this.store.bornInCountry(() => {
    const asked = this.asked()
    return asked === null ? undefined : { ...asked, page: 0 }
  })
  private readonly lastBirths = lastValue(this.firstBirths)
  protected readonly shownBirths = computed(() => {
    const answer = this.lastBirths()
    return answer?.countryCode === this.selected() ? answer : null
  })

  protected readonly looks = computed(() => [
    { value: 'chart' as const, label: this.texts.key('fan.chart') },
    { value: 'table' as const, label: this.texts.key('fan.table') },
  ])
  protected readonly layers = computed(() => [
    { value: 'births' as const, label: this.texts.key('map.layer.births') },
    { value: 'moves' as const, label: this.texts.key('map.layer.moves') },
  ])

  protected readonly sentence = computed(() => this.headline('map', this.period()))

  /** `card.map` has it in the voice of whoever sends it. */
  private headline(texts: 'map' | 'card.map', period: OriginsPeriod | undefined): string {
    if (!period) return ''
    const count = bornInAll(period.countries)
    const countries = this.countriesText(period.countries)
    if (period.century === null)
      return this.countryTexts.counted(`${texts}.born`, count, { countries })
    const century = centuryText(period.century, this.texts.language())
    return count === 0
      ? this.texts.key('map.nobody', { century })
      : this.countryTexts.counted(`${texts}.bornThen`, count, { countries, century })
  }

  private readonly tellable = this.store.cardOrigins()
  /**
   * What the headline says, of the dead alone: the page may count more. A century
   * where none of them was born is nothing to send.
   */
  protected readonly shareable = computed(() => {
    if (!this.origins.hasValue() || !this.tellable.hasValue()) return null
    const period = periodOf(this.tellable.value(), this.chosenCentury())
    // A century of the living alone is missing, and all the centuries are not an answer for it.
    if (period.century !== this.chosenCentury() || bornInAll(period.countries) === 0) return null
    return originsShareCard({
      countries: this.countryCount(period.countries),
      sentence: this.headline('card.map', period),
    })
  })

  /** Certain ones, as the cover counts them, and those that are only a guess apart. */
  private countriesText(countries: OriginsPeriod['countries']): string {
    const guesses = countries.filter(isGuess).length
    const text = this.countryCount(countries)
    return guesses === 0 || guesses === countries.length
      ? text
      : this.countryTexts.counted('map.andGuesses', guesses, { countries: text })
  }

  /** The certain ones; the guesses when there is nothing else. */
  private countryCount(countries: OriginsPeriod['countries']): string {
    const guesses = countries.filter(isGuess).length
    const certain = countries.length - guesses
    return certain === 0
      ? this.countryTexts.counted('map.guessedCountries', guesses)
      : this.countryTexts.counted('map.countries', certain)
  }

  protected readonly largestMove = computed(() => {
    const move = this.period()?.moves.at(0)
    if (move === undefined) return this.texts.key('map.noMoves')
    return this.countryTexts.counted('map.largestMove', move.count, {
      from: this.countryTexts.name(move.from),
      to: this.countryTexts.name(move.to),
    })
  })
  /** What the button to the table says; nothing while every move is drawn. */
  protected readonly hiddenMoves = computed(() => {
    const count = this.period()?.moves.length ?? 0
    return count <= DRAWN_MOVES
      ? null
      : this.texts.key('map.allMoves', { count: this.countryTexts.number(count) })
  })

  protected readonly panelLines = computed(() => {
    const country = this.selectedOrigins()
    if (!country) {
      const century = centuryText(this.chosenCentury() ?? 1, this.texts.language())
      return [this.texts.key('map.nobodyThen', { century })]
    }
    const doubt = this.countryTexts.doubt(country)
    return [
      [this.countryTexts.births(country), ...(doubt ? [doubt] : [])].join(' · '),
      this.countryTexts.years(country),
    ]
  })

  /** What the map cannot show, in words. */
  protected readonly notes = computed(() => {
    const [period, summary] = [this.period(), this.summary()]
    if (!period || !summary) return []
    const guesses = period.countries.filter(isGuess).length
    const doubtful = period.countries.reduce((sum, { approximate }) => sum + approximate, 0)
    const counted = (key: string, count: number) =>
      count === 0 ? [] : [this.countryTexts.counted(key, count)]
    return [
      ...counted('map.unknown', period.unknown),
      ...counted('map.tooBroad', period.tooBroadPlaces),
      ...counted('map.doubtful', doubtful),
      ...counted('map.guesses', guesses),
      ...(period.century === null ? [] : counted('map.undated', summary.undated)),
    ]
  })

  /** Chosen in the list, and not read yet. */
  private readonly sought = signal<string | null>(null)

  constructor() {
    afterRenderEffect(() => {
      const births = this.births()
      if (!births || this.sought() === null || this.sought() !== this.shownBirths()?.countryCode)
        return
      untracked(() => this.sought.set(null))
      births.focus()
    })
    inject(DestroyRef).onDestroy(() => clearTimeout(this.addressTimer))
  }

  /** Follows the finger at once; the address waits until it rests. */
  protected moveTo(century: number | null): void {
    clearTimeout(this.addressTimer)
    this.addressTimer = setTimeout(() => this.choose({ pages: 1 }), ADDRESS_DELAY_MS)
    this.shownCentury.set(century)
  }

  /** The slider of the other view starts still. */
  protected show(look: OriginsLook): void {
    this.isPlaying.set(false)
    void this.choose({ look })
  }

  /** On the map: the panel comes up over it, and the reader stays there. */
  protected select(country: string | null): void {
    if (country !== this.selected()) void this.choose({ country, pages: 1 })
  }

  /** In the list below, far from the panel: the reader is taken up to the persons. */
  protected selectFromList(country: string): void {
    this.sought.set(country)
    void this.choose({ country, pages: 1 })
  }

  /** The button that did this goes away with the panel. */
  protected async dismiss(): Promise<void> {
    await this.choose({ country: null, pages: 1 })
    if (this.drawing()) this.drawing()!.focus()
    else this.count()?.nativeElement.focus()
  }

  protected choose(change: Partial<OriginsChoice>): Promise<boolean> {
    const choice = { ...this.choice(), century: this.chosenCentury(), ...change }
    clearTimeout(this.addressTimer)
    this.addressTimer = undefined
    return this.router.navigate([], {
      queryParams: originsQuery(choice),
      queryParamsHandling: 'merge',
      // Going back leaves the page instead of undoing the slider step by step.
      replaceUrl: true,
      scroll: 'manual',
    })
  }
}
