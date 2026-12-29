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
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { PortraitStore } from '../../core/portrait/portrait.store'
import { TreeStore } from '../../core/tree/tree.store'
import { treeEngineErrorCode } from '../../core/tree/tree_engine_error'
import { fanShareCard } from '../../domain/sharing/fan_share_card'
import { personPath } from '../../domain/address/person_path'
import { isDeviceOnly, shareablePersonId } from '../../domain/tree/device_only_person'
import { FAN_PATH, fanPath, STAR_CHART_PATH, treePath } from '../../domain/address/tree_path'
import { fanQuery, readFanAddress, type FanChoice } from '../../domain/fan/fan_address'
import { fanColouring } from '../../domain/fan/fan_colouring'
import { ancestorPlaces, fanPlaces } from '../../domain/fan/fan_places'
import { CENTRE, stepFrom, type FanStep } from '../../domain/fan/fan_position'
import { monogram, shortNames } from '../../domain/fan/short_name'
import { PageHead } from '../../layouts/page_head/page_head'
import { HowToRead } from '../../layouts/reading/how_to_read'
import { chosenPerson } from '../../layouts/people/chosen_person'
import { deviceOnlyChoice } from '../../layouts/people/device_only_choice'
import { oneSideNote } from '../../layouts/people/one_side_note'
import { steadyChoice } from '../../layouts/people/steady_choice'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { FAN_GENERATIONS } from '../../shared/ui/fan/fan-geometry'
import type { Face } from '../../shared/ui/face/face'
import { RtFanComponent, type FanSector } from '../../shared/ui/fan/fan.component'
import { RtFanLegendComponent } from '../../shared/ui/fan/fan-legend.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtPersonPanelComponent } from '../../shared/ui/person-panel/person-panel.component'
import { RtPersonPeekComponent } from '../../shared/ui/person-peek/person-peek.component'
import { RtSplitComponent } from '../../shared/ui/split/split.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtStageFrameComponent } from '../../shared/ui/stage-frame/stage-frame.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { RtViewerRowComponent } from '../../shared/ui/viewer-row/viewer-row.component'
import { FanColourSheet } from './fan_colour_sheet'
import { FanOptions } from './fan_options'
import { FanPeople } from './fan_people'
import { FanTexts } from './fan_texts'
import { isSaidToLive } from '../../domain/tree/said_to_live'

/** The first two rings print names; the next two, the value of the colour. */
const RINGS_WITH_NAMES = 2
const RINGS_WITH_TEXT = 4

/**
 * Seven generations of ancestors at once: `/t/:slug/mi-gente/abanico` around the
 * viewer, `/t/:slug/mi-gente/abanico/:personId` around anybody else. The rest of what
 * is chosen lives in the query, as positions.
 *
 * Whoever is chosen is said over the foot of the drawing on a phone and beside it on a
 * desktop. `?look=table` is the list of everybody: on a phone in place of the drawing, on a
 * desktop a tab of the panel. "Lista" (`/t/:slug/mi-gente/lista`) is this page with it open.
 */
@Component({
  selector: 'app-fan',
  imports: [
    HowToRead,
    PageHead,
    FanColourSheet,
    FanOptions,
    FanPeople,
    RouterLink,
    RtButtonComponent,
    RtCardComponent,
    RtEmptyStateComponent,
    RtFanComponent,
    RtFanLegendComponent,
    RtListRowComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtPersonPanelComponent,
    RtPersonPeekComponent,
    RtSplitComponent,
    RtStackComponent,
    RtStageFrameComponent,
    RtTextDirective,
    RtViewerRowComponent,
    TranslocoPipe,
  ],
  providers: [FanTexts, PhraseTexts],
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
      <rt-stack fill gap="sm">
        <app-page-head
          #head
          [heading]="(lookIsSet() ? 'nav.mode.list' : 'fan.title') | transloco"
          [lead]="lead()"
          [share]="known() === 0 ? null : shareable()"
          shareId="fan.share"
          [options]="known() > 0"
        >
          <app-fan-options
            [choice]="choice()"
            [canChangeLook]="!lookIsSet()"
            [legend]="legend()"
            (lookChange)="choose({ look: $event })"
            (colours)="head.closeOptions(); colours.set(true)"
            (country)="chooseCountry($event)"
          />
        </app-page-head>
        @if (isTheirs() && oneSide(); as oneSide) {
          <rt-note data-testid="viewer.oneSide" [text]="oneSide.text" />
        }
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
          <rt-split kind="panel" [phone]="choice().look === 'table' ? 'side' : 'main'">
            <rt-stage-frame
              [enterLabel]="'stage.enter' | transloco"
              [leaveLabel]="'stage.leave' | transloco"
            >
              <rt-fan
                data-testid="fan.chart"
                data-tour="drawing"
                [sectors]="sectors()"
                [centre]="centreFace()"
                [selected]="picked()?.position ?? null"
                [label]="'fan.chartLabel' | transloco: { name: centreName() }"
                [keysLabel]="'fan.keys' | transloco"
                [zoomInLabel]="'fan.zoomIn' | transloco"
                [zoomOutLabel]="'fan.zoomOut' | transloco"
                [resetLabel]="'fan.seeAll' | transloco"
                [wholeScreenLabel]="'stage.whole' | transloco"
                (choose)="pick($event)"
                (move)="walk($event)"
                (enter)="openPerson()"
              >
                <rt-stack rtFanLegend gap="sm">
                  <p rtText="label">
                    {{ 'fan.colouredBy' | transloco: { colour: colourName() } }}
                  </p>
                  <rt-fan-legend
                    [label]="'fan.legend' | transloco"
                    [entries]="legend()"
                    (choose)="chooseCountry($event)"
                  />
                </rt-stack>
              </rt-fan>
              @if (chosen(); as person) {
                <rt-person-peek
                  data-testid="fan.peek"
                  [label]="'person.chosen' | transloco"
                  [name]="person.name"
                  [face]="person.face"
                  [detail]="person.detail"
                  [relation]="person.relation"
                  [branch]="person.branch"
                  [legendary]="person.legendary ?? false"
                  [closeLabel]="'more.dismiss' | transloco"
                  (dismiss)="dismiss()"
                >
                  <!-- Whoever exists on this device only has no page, and no fan starts from them. -->
                  @if (personLink(person.id); as link) {
                    <a
                      rt-button
                      variant="primary"
                      data-testid="fan.peek.page"
                      [routerLink]="link"
                      >{{ 'fan.seePerson' | transloco }}</a
                    >
                    @if (canBeCentre()) {
                      <button
                        rt-button
                        type="button"
                        variant="step"
                        data-testid="fan.peek.centre"
                        (click)="recentre(person.id)"
                      >
                        {{ 'fan.toCentre' | transloco }}
                      </button>
                    }
                  }
                </rt-person-peek>
              }
            </rt-stage-frame>
            <app-how-to-read rtSplitSide at="side" page="fan" />
            <rt-person-panel
              rtSplitSide
              data-testid="fan.panel"
              data-tour="panel"
              [label]="'person.panel' | transloco"
              [personLabel]="chosen()?.givenName ?? ('person.panelTab' | transloco)"
              [listLabel]="'person.everybody' | transloco"
              [person]="chosen()"
              [nobodyHeading]="'person.nobodyTitle' | transloco"
              [nobodyText]="'fan.nobodyText' | transloco"
              [seeListLabel]="'person.seeEverybody' | transloco"
              [view]="choice().look === 'table' ? 'list' : 'person'"
              (viewChange)="choose({ look: $event === 'list' ? 'table' : 'chart' })"
              (choose)="goTo($event)"
            >
              @if (chosen(); as person) {
                <ng-container ngProjectAs="[rtPanelActions]">
                  @if (personLink(person.id); as link) {
                    <a
                      rt-button
                      variant="primary"
                      data-testid="fan.panel.page"
                      [routerLink]="link"
                      >{{ 'fan.seePerson' | transloco }}</a
                    >
                    @if (canBeCentre()) {
                      <button
                        rt-button
                        type="button"
                        variant="text"
                        data-testid="fan.panel.centre"
                        (click)="recentre(person.id)"
                      >
                        {{ 'fan.toCentre' | transloco }}
                      </button>
                    }
                  }
                </ng-container>
              }
              @if (choice().look === 'table') {
                <rt-stack rtPanelList gap="sm">
                  <app-fan-people
                    [places]="places()"
                    [colouring]="colouring()"
                    [colour]="choice().colour"
                    [isTheirs]="isTheirs()"
                    [generation]="choice().generation"
                    (generationChange)="choose({ generation: $event })"
                  />
                  @if (isTheirs()) {
                    <rt-card padding="rows">
                      <a
                        rt-list-row
                        icon="arrow-up"
                        data-testid="fan.farther"
                        [routerLink]="farther()"
                        [queryParams]="{ look: 'table' }"
                        [heading]="'people.farther' | transloco"
                        [detail]="'people.fartherDetail' | transloco"
                      ></a>
                    </rt-card>
                  }
                </rt-stack>
              }
            </rt-person-panel>
          </rt-split>
          @if (choice().look === 'chart' && isTheirs() && oneSide(); as oneSide) {
            <p rtText="label" data-testid="fan.missingSide">
              {{ 'fan.missingSide.' + oneSide.missing | transloco }}
            </p>
          }
          @if (choice().look === 'chart') {
            <app-how-to-read at="page" page="fan" />
          }
          <rt-stack shown="phone">
            <p rtText="label" data-testid="fan.known">
              {{
                'fan.summary'
                  | transloco: { known: texts.count(known()), total: texts.count(total) }
              }}
            </p>
          </rt-stack>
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
  private readonly portraits = inject(PortraitStore)
  private readonly ofTheDevice = deviceOnlyChoice()
  private readonly chart = viewChild(RtFanComponent)
  private readonly frame = viewChild(RtStageFrameComponent)

  // From the address: see `fan_address.ts`.
  readonly personId = input<string>()
  readonly colour = input<unknown>()
  readonly look = input<unknown>()
  readonly place = input<unknown>()
  readonly country = input<unknown>()
  readonly gen = input<unknown>()
  /** From the route: the page is one look alone ("Lista"), and has nothing to switch it with. */
  readonly lookIsSet = input(false)

  protected readonly choice = computed(() =>
    readFanAddress({
      colour: this.colour(),
      look: this.look(),
      place: this.place(),
      country: this.country(),
      gen: this.gen(),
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
  protected readonly picked = computed(() => this.byPosition().get(this.choice().place ?? 0))
  protected readonly canBeCentre = computed(() => this.picked()?.position !== CENTRE)
  private readonly person = chosenPerson(() => {
    const id = this.picked()?.person.id
    return id === undefined || isDeviceOnly(id) ? null : id
  })
  /** With what this drawing says of them: the value of its colour, and that they come twice. */
  private readonly answered = computed(() => {
    const place = this.picked()
    if (place === undefined) return null
    const person = isDeviceOnly(place.person.id) ? this.ofTheDevice(place.person) : this.person()
    if (person?.id !== place.person.id) return null
    const remarks = [
      place.person.living && !isDeviceOnly(person.id) && this.store.withholdsLiving()
        ? this.texts.key('person.livingHidden')
        : this.value(),
      place.repeated ? this.texts.key('fan.repeated') : null,
    ].filter((text) => text !== null)
    return {
      ...person,
      // Around somebody else the colours are of the grandparents of that person.
      ...(!this.isTheirs() && { branch: undefined }),
      lines: [...person.lines, ...remarks],
      detail: [person.detail, ...remarks].filter((text) => text !== '').join(' · '),
    }
  })

  protected readonly chosen = steadyChoice(
    () => this.picked() !== undefined,
    () => this.answered()
  )

  protected readonly oneSide = oneSideNote()
  protected readonly lead = computed(() => {
    if (this.known() === 0 || (this.isTheirs() && this.oneSide() !== null)) return undefined
    if (this.choice().look === 'table') return this.texts.key('fan.leadTable')
    return this.isYou()
      ? this.texts.key('fan.lead')
      : this.texts.key('fan.leadOther', { name: this.centreName() })
  })
  /** The way on from the last generation of the fan. */
  protected readonly farther = computed(() => `${treePath(this.slug())}/${STAR_CHART_PATH}`)

  protected readonly colouring = computed(() =>
    fanColouring(this.places(), FAN_GENERATIONS, this.choice(), this.texts.language())
  )

  /** The grandparent is in the relationship and in the marker. */
  private readonly value = computed(() => {
    const { colour } = this.choice()
    const place = this.picked()
    if (colour === 'grandparent' || !place) return null
    const { value } = this.colouring().markAt(place.position)
    // A colour says nothing of whoever is in no record.
    if (value === '') return null
    return this.texts.key('fan.valueOf', { name: this.colourName(), value: this.texts.say(value) })
  })
  protected readonly colourName = computed(() =>
    this.texts.key(`fan.colour.${this.choice().colour}`)
  )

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

  /** The centre is whoever looks, and not somebody whose tree they only look at. */
  private readonly isYou = computed(() => {
    const who = this.store.whoLooks()
    return this.isTheirs() && (who === 'you' || who === 'outside')
  })
  protected readonly centreFace = computed<Face>(() => {
    const { id = '', name = '' } = this.centre()?.person ?? {}
    return {
      portrait: this.portraits.of(id),
      initials: this.isYou() ? this.texts.key('fan.you') : monogram(name),
      you: this.isYou(),
    }
  })
  protected readonly centreName = computed(() => {
    const centre = this.centre()
    return this.isYou() || !centre ? this.texts.key('fan.you') : this.texts.name(centre.person)
  })

  /** `null` for whoever exists on this device only: they have no page. */
  protected personLink(personId: string): string | null {
    return personPath(this.slug(), personId)
  }

  protected walk(step: FanStep): void {
    const places = this.byPosition()
    // The first key finds somebody to start from.
    const from = this.picked()?.position
    const to =
      from === undefined ? CENTRE : stepFrom(from, step, (position) => places.has(position))
    if (to !== null) this.pick(to)
  }

  /** Whoever is pressed is what one looks at next, and no longer the list beside the drawing. */
  protected pick(place: number): void {
    this.choose({ place, look: 'chart' })
  }

  /** A relative of whoever is chosen: their place beside this one, or anywhere, or their page. */
  protected goTo(personId: string): void {
    const at = this.picked()?.position ?? CENTRE
    const near = [2 * at, 2 * at + 1, at >> 1, at ^ 1]
    const isTheirs = (position: number) => this.byPosition().get(position)?.person.id === personId
    const place =
      near.find(isTheirs) ?? this.places().find(({ person }) => person.id === personId)?.position
    if (place !== undefined) return this.pick(place)
    const page = this.personLink(personId)
    if (page !== null) void this.router.navigateByUrl(page)
  }

  protected openPerson(): void {
    const id = this.picked()?.person.id
    const page = id === undefined ? null : this.personLink(id)
    if (page !== null) void this.router.navigateByUrl(page)
  }

  /** Before the sheet goes, and the focus with it. */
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

  /** The look of "Lista" is in its route. */
  private query(change: Partial<FanChoice>) {
    const query = fanQuery({ ...this.choice(), ...change })
    return this.lookIsSet() ? { ...query, look: null } : query
  }

  protected choose(change: Partial<FanChoice>): void {
    if (this.lookIsSet() && change.look === 'chart') {
      // The drawing is another page of the same people.
      const queryParams = fanQuery({ ...this.choice(), ...change })
      void this.router.navigate(['/t', this.slug(), ...FAN_PATH.split('/')], { queryParams })
      return
    }
    void this.router.navigate([], {
      queryParams: this.query(change),
      queryParamsHandling: 'merge',
      // Going back leaves the page instead of undoing taps one by one.
      replaceUrl: true,
      scroll: 'manual',
    })
  }
}
