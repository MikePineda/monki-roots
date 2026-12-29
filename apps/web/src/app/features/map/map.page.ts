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
  resource,
  signal,
  untracked,
  viewChild,
} from '@angular/core'
import { Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { WorldMapClient } from '../../core/world/world_map.client'
import { whenFree } from '../../core/when_free'
import { centuryText } from '../../domain/century'
import { listed } from '../../domain/listed'
import { nineInTenBirths } from '../../domain/origins/first_view'
import { bornIn, bornInAll, isGuess } from '../../domain/origins/origin_counts'
import {
  originsQuery,
  readOriginsAddress,
  type OriginsChoice,
  type OriginsLook,
} from '../../domain/origins/origins_address'
import { periodOf } from '../../domain/origins/origins_period'
import { countryCountPhrase, originsHeadline } from '../../domain/origins/origins_headline'
import { originsShareCard } from '../../domain/sharing/origins_share_card'
import { PageHead } from '../../layouts/page_head/page_head'
import { HowToRead } from '../../layouts/reading/how_to_read'
import { steadyChoice } from '../../layouts/people/steady_choice'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import {
  RtPlacePanelComponent,
  type PlaceView,
} from '../../shared/ui/place-panel/place-panel.component'
import { RtPlacePeekComponent } from '../../shared/ui/place-peek/place-peek.component'
import { RtSplitComponent } from '../../shared/ui/split/split.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtStageFrameComponent } from '../../shared/ui/stage-frame/stage-frame.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { RtWorldMapCaptionComponent } from '../../shared/ui/world-map/world-map-caption.component'
import { RtWorldMapLegendComponent } from '../../shared/ui/world-map/world-map-legend.component'
import { RtWorldMapComponent } from '../../shared/ui/world-map/world-map.component'
import { BirthTexts } from './birth_texts'
import { BirthsSection } from './births_section'
import { CenturyChooser } from './century_chooser'
import { CountryRanking } from './country_ranking'
import { CountryTexts } from './country_texts'
import { MapOptions } from './map_options'
import { MovesTable } from './moves_table'
import { DRAWN_MOVES, OriginsMarks } from './origins_marks'

/** Browsers refuse an address that changes at every step of a drag. */
const ADDRESS_DELAY_MS = 300
/** Faces in the sheet over the map. */
const PEEK_FACES = 4
/** Countries in the sentence over the map. */
const NAMED = 3

/**
 * Where the ancestors were born: a map shaded by country, a slider over the
 * centuries, the moves from the country of a parent to the one of a child, and all
 * of it as a list: under the map or as a mode of its own on a phone, beside it on a desktop. The worker counts every century at once, so the
 * slider asks it for nothing. What is chosen lives in the address, as numbers and codes.
 */
@Component({
  selector: 'app-map',
  imports: [
    HowToRead,
    PageHead,
    BirthsSection,
    CenturyChooser,
    CountryRanking,
    MapOptions,
    MovesTable,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtPlacePanelComponent,
    RtPlacePeekComponent,
    RtSplitComponent,
    RtStackComponent,
    RtStageFrameComponent,
    RtTextDirective,
    RtWorldMapCaptionComponent,
    RtWorldMapComponent,
    RtWorldMapLegendComponent,
    TranslocoPipe,
  ],
  providers: [PhraseTexts, CountryTexts, BirthTexts, OriginsMarks],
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
      <rt-stack fill gap="sm">
        <app-page-head
          [heading]="(lookIsSet() ? 'nav.mode.countries' : 'nav.mode.map') | transloco"
          [share]="summary.whole.countries.length > 0 ? shareable() : null"
          shareId="map.share"
          [options]="summary.whole.countries.length > 0"
        >
          <app-map-options
            [choice]="choice()"
            [canChangeLook]="!lookIsSet()"
            [legend]="legend()"
            (lookChange)="show($event)"
            (layerChange)="choose({ layer: $event })"
          />
        </app-page-head>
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
          <rt-world-map-caption data-testid="map.largest" [text]="largest()" />
          <rt-split kind="panel" [phone]="choice().look === 'table' ? 'side' : 'both'">
            <rt-stage-frame
              [enterLabel]="'stage.enter' | transloco"
              [leaveLabel]="'stage.leave' | transloco"
            >
              @if (world.hasValue()) {
                <rt-world-map
                  data-testid="map.world"
                  [world]="world.value()"
                  [shades]="marks.shades(period()!)"
                  [lines]="marks.lines(period()!, choice().layer)"
                  [frame]="frame()"
                  [subject]="subject()"
                  [watched]="watched()"
                  [selected]="selected()"
                  [label]="'map.drawing' | transloco"
                  [keysLabel]="'map.keys' | transloco"
                  [zoomInLabel]="'fan.zoomIn' | transloco"
                  [zoomOutLabel]="'fan.zoomOut' | transloco"
                  [fitLabel]="'map.fit' | transloco"
                  [wholeLabel]="'map.whole' | transloco"
                  [wholeScreenLabel]="'stage.whole' | transloco"
                  (choose)="select($event)"
                  (outsideChange)="outside.set($event)"
                >
                  <rt-world-map-legend
                    rtMapLegend
                    [label]="'map.legend' | transloco"
                    [entries]="legend()"
                  />
                </rt-world-map>
                <rt-world-map-caption data-testid="map.outside" [text]="outsideText()">
                  <button
                    rt-button
                    type="button"
                    variant="text"
                    data-testid="map.seeWorld"
                    (click)="map()?.showWorld()"
                  >
                    {{ 'map.seeWorld' | transloco }}
                  </button>
                </rt-world-map-caption>
              } @else if (world.error()) {
                <rt-stack gap="sm">
                  <rt-note
                    icon="circle-alert"
                    data-testid="map.failed"
                    [text]="'map.worldFailed' | transloco"
                  />
                  <rt-stack direction="row">
                    <button rt-button type="button" (click)="world.reload()">
                      {{ 'tree.retry' | transloco }}
                    </button>
                  </rt-stack>
                </rt-stack>
              } @else {
                <rt-loading-state [label]="'map.loadingWorld' | transloco" />
              }
              <app-century-chooser
                [summary]="summary"
                [century]="chosenCentury()"
                (centuryChange)="moveTo($event)"
                (playingChange)="isPlaying.set($event)"
              />
              @if (choice().layer === 'moves') {
                <p rtText="body" data-testid="map.largestMove">{{ largestMove() }}</p>
                @if (hiddenMoves()) {
                  <rt-stack direction="row">
                    <button
                      rt-button
                      type="button"
                      data-testid="map.allMoves"
                      (click)="showMoves()"
                    >
                      {{ hiddenMoves() }}
                    </button>
                  </rt-stack>
                }
              }
              @if (place(); as place) {
                <rt-place-peek
                  data-testid="map.panel"
                  [label]="'map.selected' | transloco"
                  [name]="place.name"
                  [detail]="place.lines.join(' · ')"
                  [people]="faces()"
                  [peopleLabel]="'map.bornIn' | transloco: { country: place.name }"
                  [closeLabel]="'more.dismiss' | transloco"
                  (dismiss)="dismiss()"
                >
                  @if (selectedOrigins()) {
                    <button
                      rt-button
                      type="button"
                      variant="primary"
                      data-testid="map.seePeople"
                      (click)="seePeople()"
                    >
                      {{ 'map.seePeople' | transloco }}
                    </button>
                  }
                </rt-place-peek>
              }
            </rt-stage-frame>
            <!-- Under the map on a phone, where the drawing comes first. -->
            @if (choice().look === 'chart') {
              <app-how-to-read rtSplitSide at="page" page="map" />
            }
            <app-how-to-read rtSplitSide at="side" page="map" />
            <rt-place-panel
              rtSplitSide
              data-testid="map.side"
              [label]="'map.panel' | transloco"
              [placeLabel]="place()?.name ?? ('map.panelTab' | transloco)"
              [listLabel]="'map.everyCountry' | transloco"
              [place]="place()"
              [nowhereHeading]="'map.nowhereTitle' | transloco"
              [nowhereText]="'map.nowhereText' | transloco"
              [(view)]="view"
            >
              @if (lastBirths(); as answer) {
                <app-births-section
                  rtPanelPlace
                  [answer]="answer"
                  [pages]="choice().pages"
                  (pagesChange)="choose({ pages: $event })"
                />
              }
              <button
                rt-button
                rtPanelActions
                type="button"
                variant="step"
                data-testid="map.leave"
                (click)="dismiss()"
              >
                {{ 'map.leave' | transloco }}
              </button>
              <ng-container ngProjectAs="[rtPanelList]">
                @if (choice().look === 'table') {
                  <!-- The map has its own over there on a desktop. -->
                  <rt-stack shown="phone">
                    <app-century-chooser
                      [summary]="summary"
                      [century]="chosenCentury()"
                      (centuryChange)="moveTo($event)"
                      (playingChange)="isPlaying.set($event)"
                    />
                  </rt-stack>
                }
                <app-country-ranking
                  [countries]="period()!.countries"
                  [selected]="selected()"
                  [whole]="choice().wholeList"
                  [isTable]="choice().look === 'table'"
                  (choose)="selectFromList($event)"
                  (wholeChange)="choose({ wholeList: $event })"
                />
                @if (choice().look === 'table') {
                  <app-moves-table [period]="period()!" />
                }
                @for (note of notes(); track note) {
                  <rt-note icon="file-question-mark" data-testid="map.note" [text]="note" />
                }
                <rt-note icon="feather" [text]="'map.today' | transloco" />
              </ng-container>
            </rt-place-panel>
          </rt-split>
        } @else {
          <rt-empty-state
            data-testid="map.empty"
            [heading]="(summary.unplaced > 0 ? 'map.unplacedTitle' : 'map.emptyTitle') | transloco"
            [text]="(summary.unplaced > 0 ? 'map.unplacedText' : 'map.emptyText') | transloco"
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
  protected readonly marks = inject(OriginsMarks)
  private readonly countryTexts = inject(CountryTexts)
  private readonly birthTexts = inject(BirthTexts)
  private readonly texts = inject(PhraseTexts)
  private readonly router = inject(Router)

  // From the query of the address: see `origins_address.ts`. They come behind what is on screen.
  readonly century = input<unknown>()
  readonly country = input<unknown>()
  readonly pages = input<unknown>()
  readonly layer = input<unknown>()
  readonly look = input<unknown>()
  readonly all = input<unknown>()
  /** From the route: the page is one look alone ("Países"), and has nothing to switch it with. */
  readonly lookIsSet = input(false)

  protected readonly births = viewChild(BirthsSection)
  protected readonly map = viewChild(RtWorldMapComponent)
  private readonly frameOfMap = viewChild(RtStageFrameComponent)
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
  private readonly answered = lastValue(this.firstBirths)
  private readonly shownBirths = computed(() => {
    const answer = this.answered()
    return answer?.countryCode === this.selected() ? answer : null
  })
  /** The country before stays while the next one is counted: the sheet does not close and open. */
  protected readonly lastBirths = steadyChoice(
    () => this.selected() !== null,
    () => this.shownBirths()
  )
  /** What the sheet and the panel say of the chosen country. */
  protected readonly place = computed(() => {
    const code = this.lastBirths()?.countryCode
    return code === undefined
      ? null
      : { name: this.countryTexts.name(code), lines: this.linesOf(code) }
  })
  protected readonly faces = computed(() =>
    (this.lastBirths()?.rows ?? []).slice(0, PEEK_FACES).map((row) => this.birthTexts.face(row))
  )
  /** Of the panel: whichever country is chosen, or all of them. */
  protected readonly view = linkedSignal<string | null, PlaceView>({
    source: this.selected,
    computation: (country) => (country === null ? 'list' : 'place'),
  })

  protected readonly legend = computed(() => this.marks.legend(this.choice().layer))
  protected readonly outside = signal<readonly string[]>([])
  /** The countries to look for outside the view: the viewer's own is one of them. */
  protected readonly watched = computed(() => {
    const codes = this.period()?.countries.map(({ countryCode }) => countryCode) ?? []
    const own = this.summary()?.viewerCountry ?? null
    return own === null || codes.includes(own) ? codes : [...codes, own]
  })
  protected readonly outsideText = computed(() => {
    const period = this.period()
    const own = this.summary()?.viewerCountry ?? null
    return period ? this.marks.outside(period, this.outside(), own) : ''
  })
  /** "Los que más: México (210), España (80) y Portugal (12)." */
  protected readonly largest = computed(() => {
    const countries = (this.period()?.countries ?? []).filter((country) => !isGuess(country))
    if (countries.length === 0) return ''
    const named = listed(
      countries
        .slice(0, NAMED)
        .map(
          (country) =>
            `${this.countryTexts.name(country.countryCode)} (${this.countryTexts.number(bornIn(country))})`
        ),
      this.texts.language()
    )
    return this.texts.key(countries.length > NAMED ? 'map.mostIn' : 'map.allIn', {
      countries: named,
    })
  })

  protected readonly sentence = computed(() => {
    const period = this.period()
    return period ? this.texts.say(originsHeadline('map', period, this.texts.language())) : ''
  })

  private readonly tellable = this.store.cardOrigins()
  /** For the card, which draws it also when the page shows the tables. */
  private readonly worldClient = inject(WorldMapClient)
  protected readonly world = resource({ loader: () => this.worldClient.load() })
  /**
   * What the headline says, of the dead alone: the page may count more. A century
   * where none of them was born is nothing to send.
   */
  protected readonly shareable = computed(() => {
    if (!this.origins.hasValue() || !this.tellable.hasValue()) return null
    // Without the file of the world the card says the same without a map.
    if (this.world.isLoading()) return null
    const period = this.tellable.value().find(({ century }) => century === this.chosenCentury())
    if (!period || bornInAll(period.countries) === 0) return null
    const language = this.texts.language()
    return originsShareCard({
      countries: countryCountPhrase(period.countries, language),
      sentence: originsHeadline('card.map', period, language),
      ...(this.world.hasValue() && {
        map: { world: this.world.value(), origins: period.countries },
      }),
    })
  })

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

  private linesOf(code: string): string[] {
    const country = this.period()?.countries.find(({ countryCode }) => countryCode === code)
    if (!country) {
      const century = centuryText(this.chosenCentury() ?? 1, this.texts.language())
      return [this.texts.key('map.nobodyThen', { century })]
    }
    const doubt = this.countryTexts.doubt(country)
    return [
      [this.countryTexts.births(country), ...(doubt ? [doubt] : [])].join(' · '),
      this.countryTexts.years(country),
    ]
  }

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

  /** Every move is in the list of the countries: on a desktop that is beside the map. */
  protected showMoves(): void {
    this.view.set('list')
    this.show('table')
  }

  /** From the sheet, which can stand over a map that has the whole screen. */
  protected seePeople(): void {
    this.frameOfMap()?.leave()
    this.view.set('place')
    this.sought.set(this.selected())
  }

  /** On the map: the sheet comes up over it, and the reader stays there. */
  protected select(country: string | null): void {
    if (country !== this.selected()) void this.choose({ country, pages: 1 })
    else if (country !== null) this.view.set('place')
  }

  /** In the list, which may be far below: the reader is taken up to the persons. */
  protected selectFromList(country: string): void {
    this.view.set('place')
    this.sought.set(country)
    void this.choose({ country, pages: 1 })
  }

  /** The button that did this goes away with the panel. */
  protected async dismiss(): Promise<void> {
    await this.choose({ country: null, pages: 1 })
    const map = this.choice().look === 'chart' ? this.map() : undefined
    if (map) map.focus()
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
