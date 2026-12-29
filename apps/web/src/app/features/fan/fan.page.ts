import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core'
import { Router, RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { treeEngineErrorCode } from '../../core/tree/tree_engine_error'
import { fanShareCard } from '../../domain/sharing/fan_share_card'
import { personPath } from '../../domain/address/person_path'
import { shareablePersonId } from '../../domain/tree/device_only_person'
import { FAN_PATH, fanPath } from '../../domain/address/tree_path'
import { fanQuery, readFanAddress, type FanChoice } from '../../domain/fan/fan_address'
import { fanColouring } from '../../domain/fan/fan_colouring'
import { ancestorPlaces, fanPlaces } from '../../domain/fan/fan_places'
import { CENTRE, stepFrom, type FanStep } from '../../domain/fan/fan_position'
import { initials, shortNames } from '../../domain/fan/short_name'
import { PageHead } from '../../layouts/page_head/page_head'
import { OneSideNote } from '../../layouts/people/one_side_note'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { FAN_GENERATIONS } from '../../shared/ui/fan/fan-geometry'
import { RtFanComponent, type FanSector } from '../../shared/ui/fan/fan.component'
import { RtFanDockComponent } from '../../shared/ui/fan/fan-dock.component'
import { RtFanLegendComponent } from '../../shared/ui/fan/fan-legend.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtStageFrameComponent } from '../../shared/ui/stage-frame/stage-frame.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { RtViewerRowComponent } from '../../shared/ui/viewer-row/viewer-row.component'
import { FanColourSheet } from './fan_colour_sheet'
import { FanSelection } from './fan_selection'
import { FanTable } from './fan_table'
import { FanTexts } from './fan_texts'
import { isSaidToLive } from '../../domain/tree/said_to_live'

/** The first two rings print names; the next two, the value of the colour. */
const RINGS_WITH_NAMES = 2
const RINGS_WITH_TEXT = 4

/**
 * Seven generations of ancestors at once: `/t/:slug/mi-gente/abanico` around the
 * viewer, `/t/:slug/mi-gente/abanico/:personId` around anybody else. The rest of what
 * is chosen lives in the query, as positions.
 */
@Component({
  selector: 'app-fan',
  imports: [
    PageHead,
    FanColourSheet,
    FanSelection,
    FanTable,
    OneSideNote,
    RouterLink,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtFanComponent,
    RtFanDockComponent,
    RtFanLegendComponent,
    RtListRowComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtSegmentedControlComponent,
    RtStackComponent,
    RtStageFrameComponent,
    RtTextDirective,
    RtViewerRowComponent,
    TranslocoPipe,
  ],
  providers: [FanTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (fan.error() && isUnknown()) {
      <rt-empty-state
        data-testid="fan.unknown"
        icon="file-question-mark"
        [level]="1"
        [heading]="'person.unknownTitle' | transloco"
        [text]="'fan.unknownText' | transloco"
      >
        <a
          rt-list-row
          icon="target"
          [routerLink]="home()"
          [heading]="'fan.backToYou' | transloco"
        ></a>
      </rt-empty-state>
    } @else if (fan.error()) {
      <rt-empty-state
        data-testid="fan.failed"
        icon="circle-alert"
        [level]="1"
        [heading]="'tree.failedTitle' | transloco"
        [text]="'tree.failedText' | transloco"
      >
        <button rt-button type="button" (click)="store.restart()">
          {{ 'tree.retry' | transloco }}
        </button>
      </rt-empty-state>
    } @else if (centre(); as centre) {
      <rt-stack gap="sm">
        <app-page-head
          [heading]="'fan.title' | transloco"
          [share]="known() === 0 ? null : shareable()"
          shareId="fan.share"
        />
        @if (!isTheirs()) {
          <rt-viewer-row
            data-testid="fan.centre"
            [label]="'fan.startsFrom' | transloco"
            [name]="texts.name(centre.person)"
            [action]="'fan.backToYou' | transloco"
            (act)="recentre(store.viewer())"
          />
        }
        @if (known() === 0) {
          <rt-empty-state
            data-testid="fan.empty"
            [heading]="(isTheirs() ? 'fan.emptyTitle' : 'fan.emptyTitleOther') | transloco"
            [text]="'fan.emptyText' | transloco"
          />
        } @else {
          @if (!lookIsSet()) {
            <rt-segmented-control
              testId="fan.view"
              [label]="'fan.view' | transloco"
              [options]="[
                { value: 'chart', label: ('fan.chart' | transloco) },
                { value: 'table', label: ('fan.table' | transloco) },
              ]"
              [value]="choice().look"
              (valueChange)="choose({ look: $event })"
            />
          }
          <button
            rt-list-row
            type="button"
            icon="palette"
            aria-haspopup="dialog"
            data-testid="fan.colourBy"
            [heading]="'fan.colour.' + choice().colour | transloco"
            [detail]="'fan.colourBy' | transloco"
            [action]="'viewer.change' | transloco"
            (click)="colours.set(true)"
          ></button>
          @if (choice().look === 'chart') {
            <rt-stage-frame
              [enterLabel]="'stage.enter' | transloco"
              [leaveLabel]="'stage.leave' | transloco"
            >
              <rt-fan
                data-testid="fan.chart"
                [sectors]="sectors()"
                [centre]="centreText()"
                [selected]="selected()?.position ?? null"
                [label]="'fan.chartLabel' | transloco: { name: centreName() }"
                [keysLabel]="'fan.keys' | transloco"
                [zoomInLabel]="'fan.zoomIn' | transloco"
                [zoomOutLabel]="'fan.zoomOut' | transloco"
                [resetLabel]="'fan.zoomReset' | transloco"
                (choose)="choose({ place: $event })"
                (move)="walk($event)"
                (enter)="openPerson()"
              />
              @if (selected(); as place) {
                <rt-fan-dock>
                  <app-fan-selection
                    [place]="place"
                    [places]="byPosition()"
                    [viewerId]="store.viewer()"
                    [value]="value()"
                    [link]="personLink(place.person.id)"
                    (walk)="walk($event)"
                    (recentre)="recentre(place.person.id)"
                    (dismiss)="dismiss()"
                  />
                </rt-fan-dock>
              }
            </rt-stage-frame>
          }
          <rt-fan-legend
            data-testid="fan.legend"
            [label]="'fan.legend' | transloco"
            [entries]="legend()"
            (choose)="chooseCountry($event)"
          />
          <p rtText="label" data-testid="fan.known">
            {{
              (choice().look === 'chart' ? 'fan.summaryTap' : 'fan.summary')
                | transloco: { known: texts.count(known()), total: texts.count(total) }
            }}
          </p>
          @if (isTheirs()) {
            <app-one-side-note />
          }
          @if (choice().look === 'table') {
            <app-fan-table
              [places]="places()"
              [colouring]="colouring()"
              [colour]="choice().colour"
              [slug]="slug()"
            />
          }
        }
        @if (store.staleReason(); as reason) {
          <rt-note
            icon="hourglass"
            data-testid="fan.stale"
            [text]="(reason === 'offline' ? 'tree.staleOffline' : 'tree.staleFailed') | transloco"
          />
        }
      </rt-stack>
      <app-fan-colour-sheet
        [(open)]="colours"
        [chosen]="choice().colour"
        (choose)="choose({ colour: $event })"
      />
    } @else {
      <rt-loading-state data-testid="fan.loading" [label]="'fan.loading' | transloco" />
    }
  `,
})
export default class FanPage {
  protected readonly store = inject(TreeStore)
  protected readonly texts = inject(FanTexts)
  private readonly router = inject(Router)
  private readonly chart = viewChild(RtFanComponent)
  private readonly frame = viewChild(RtStageFrameComponent)

  // From the address: see `fan_address.ts`.
  readonly personId = input<string>()
  readonly colour = input<unknown>()
  readonly look = input<unknown>()
  readonly place = input<unknown>()
  readonly country = input<unknown>()
  /** From the route: the page is one look alone ("Lista"), and has nothing to switch it with. */
  readonly lookIsSet = input(false)

  protected readonly choice = computed(() =>
    readFanAddress({
      colour: this.colour(),
      look: this.look(),
      place: this.place(),
      country: this.country(),
    })
  )

  protected readonly fan = this.store.ancestorFan(
    () => FAN_GENERATIONS,
    () => this.personId()
  )
  /** The fan before stays until the next one is ready. */
  private readonly shown = lastValue(this.fan)
  protected readonly isUnknown = computed(
    () => treeEngineErrorCode(this.fan.error()) === 'E_UNKNOWN_PERSON'
  )

  protected readonly slug = computed(() => this.store.slug() ?? '')
  protected readonly home = computed(() => fanPath(this.slug()))
  protected readonly colours = signal(false)

  protected readonly places = computed(() => {
    const fan = this.shown()
    return fan === undefined ? [] : fanPlaces(fan)
  })
  protected readonly byPosition = computed(
    () => new Map(this.places().map((place) => [place.position, place]))
  )
  protected readonly centre = computed(() => this.byPosition().get(CENTRE))
  protected readonly isTheirs = computed(() => this.centre()?.person.id === this.store.viewer())
  protected readonly known = computed(() => ancestorPlaces(this.places()).length)
  protected readonly total = 2 ** (FAN_GENERATIONS + 1) - 2

  private readonly tellable = this.store.cardFan()
  /** The viewer's own fan: a card speaks in the first person, and around somebody else it cannot. */
  protected readonly shareable = computed(() => {
    const fan = this.isTheirs() && this.tellable.hasValue() ? this.tellable.value() : null
    return fan && fanShareCard(fan, this.texts.language())
  })

  /** An address can ask for a place where nobody is known any more. */
  protected readonly selected = computed(() => this.byPosition().get(this.choice().place ?? 0))

  protected readonly colouring = computed(() =>
    fanColouring(this.places(), FAN_GENERATIONS, this.choice(), this.texts.language())
  )

  /** The grandparent is in the relationship and in the marker. */
  protected readonly value = computed(() => {
    const { colour } = this.choice()
    const place = this.selected()
    if (colour === 'grandparent' || !place) return null
    const { value } = this.colouring().markAt(place.position)
    // A colour says nothing of whoever is in no record.
    if (value === '') return null
    return { name: { key: `fan.colour.${colour}`, params: {} }, text: value }
  })

  protected readonly sectors = computed<FanSector[]>(() =>
    this.places().map(({ position, generation, person }) => {
      const { tone, short } = this.colouring().markAt(position)
      const names = shortNames(person)
      const texts =
        generation > RINGS_WITH_TEXT
          ? []
          : generation > RINGS_WITH_NAMES
            ? short
            : names.length > 0
              ? names
              : [this.texts.key(isSaidToLive(person) ? 'fan.livingShort' : 'thread.unnamed')]
      return { position, key: person.id, tone, texts }
    })
  )

  protected readonly legend = computed(() =>
    this.colouring().legend.map((item) => ({
      ...item,
      label: this.texts.say(item.label),
      count: this.texts.count(item.count),
    }))
  )

  protected readonly centreText = computed(() =>
    this.isTheirs() ? this.texts.key('fan.you') : initials(this.centre()?.person.name ?? '')
  )
  protected readonly centreName = computed(() => {
    const centre = this.centre()
    return this.isTheirs() || !centre ? this.texts.key('fan.you') : this.texts.name(centre.person)
  })

  /** `null` for whoever exists on this device only: they have no page. */
  protected personLink(personId: string): string | null {
    return personPath(this.slug(), personId)
  }

  protected walk(step: FanStep): void {
    const places = this.byPosition()
    // The first key finds somebody to start from.
    const from = this.selected()?.position
    const to =
      from === undefined ? CENTRE : stepFrom(from, step, (position) => places.has(position))
    if (to !== null) this.choose({ place: to })
  }

  protected openPerson(): void {
    const id = this.selected()?.person.id
    const page = id === undefined ? null : this.personLink(id)
    if (page !== null) void this.router.navigateByUrl(page)
  }

  /** Before the panel goes, and the focus with it. */
  protected dismiss(): void {
    this.chart()?.focus()
    this.choose({ place: null })
  }

  protected chooseCountry(code: string): void {
    this.choose({ country: this.colouring().legend.findIndex(({ id }) => id === code) })
  }

  /** Another fan is another page: going back returns to this one. */
  protected recentre(personId: string | null): void {
    this.chart()?.focus()
    // Whoever exists on this device only is never the centre of an address.
    const isHome = personId === null || personId === this.store.viewer()
    const centre = isHome ? null : shareablePersonId(personId)
    const fan = ['/t', this.slug(), ...FAN_PATH.split('/')]
    void this.router.navigate([...fan, ...(centre === null ? [] : [centre])], {
      queryParams: fanQuery({ ...this.choice(), place: null, country: 0 }),
      // Over the whole screen one step back leaves the mode, whoever is in the middle.
      replaceUrl: this.frame()?.isWhole() ?? false,
    })
  }

  protected choose(change: Partial<FanChoice>): void {
    void this.router.navigate([], {
      queryParams: fanQuery({ ...this.choice(), ...change }),
      queryParamsHandling: 'merge',
      // Going back leaves the page instead of undoing taps one by one.
      replaceUrl: true,
      scroll: 'manual',
    })
  }
}
