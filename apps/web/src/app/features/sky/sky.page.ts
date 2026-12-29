import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core'
import { Router, RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { DEFAULT_LEGEND_CUTOFF_YEAR } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { personPath } from '../../domain/address/person_path'
import { shortNames } from '../../domain/fan/short_name'
import { skyShareCard } from '../../domain/sharing/sky_share_card'
import { readSkyAddress, skyQuery, type SkyChoice } from '../../domain/sky/sky_address'
import { isDeviceOnly } from '../../domain/tree/device_only_person'
import { yearText } from '../../domain/year_text'
import { PageHead } from '../../layouts/page_head/page_head'
import { HowToRead } from '../../layouts/reading/how_to_read'
import { chosenPerson } from '../../layouts/people/chosen_person'
import { deviceOnlyChoice } from '../../layouts/people/device_only_choice'
import { oneSideNote } from '../../layouts/people/one_side_note'
import { steadyChoice } from '../../layouts/people/steady_choice'
import { viewerWords } from '../../layouts/people/viewer_words'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtPersonPanelComponent } from '../../shared/ui/person-panel/person-panel.component'
import { RtPersonPeekComponent } from '../../shared/ui/person-peek/person-peek.component'
import { RtSplitComponent } from '../../shared/ui/split/split.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtStageFrameComponent } from '../../shared/ui/stage-frame/stage-frame.component'
import { RtStarChartComponent } from '../../shared/ui/star-chart/star-chart.component'
import {
  RtStarLegendComponent,
  type StarLegendEntry,
} from '../../shared/ui/star-chart/star-legend.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { SkyOptions } from './sky_options'
import { SkyTable } from './sky_table'
import { SkyTexts } from './sky_texts'

/**
 * Every known ancestor at once, each one a star: `/t/:slug/mi-gente/cielo`. The viewer is
 * the pole. What the list shows is in the address; the selected star is only here, and is
 * said over the foot of the drawing on a phone and beside it on a desktop. `?look=table` is
 * the list: on a phone in place of the drawing, on a desktop a tab of the panel.
 */
@Component({
  selector: 'app-sky',
  imports: [
    HowToRead,
    PageHead,
    RouterLink,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtPersonPanelComponent,
    RtPersonPeekComponent,
    RtSplitComponent,
    RtStackComponent,
    RtStageFrameComponent,
    RtStarChartComponent,
    RtStarLegendComponent,
    RtTextDirective,
    SkyOptions,
    SkyTable,
    TranslocoPipe,
  ],
  providers: [PhraseTexts, SkyTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (sky.error()) {
      <rt-empty-state
        data-testid="sky.failed"
        icon="circle-alert"
        [level]="1"
        [heading]="'tree.failedTitle' | transloco"
        [text]="'tree.failedText' | transloco"
      >
        <button rt-button type="button" (click)="store.restart()">
          {{ 'tree.retry' | transloco }}
        </button>
      </rt-empty-state>
    } @else if (chart(); as chart) {
      <rt-stack fill gap="sm">
        <app-page-head
          [heading]="'nav.mode.sky' | transloco"
          [lead]="lead()"
          [share]="chart.ancestors === 0 ? null : shareable()"
          shareId="sky.share"
          [options]="chart.ancestors > 0"
        >
          <app-sky-options
            [look]="choice().look"
            [legend]="legend()"
            (lookChange)="choose({ look: $event })"
          />
        </app-page-head>
        @if (chart.ancestors > 0 && oneSide(); as oneSide) {
          <rt-note data-testid="viewer.oneSide" [text]="oneSide.text" />
        }
        @if (chart.ancestors === 0) {
          <rt-empty-state
            data-testid="sky.empty"
            [heading]="'sky.emptyTitle' | transloco"
            [text]="'sky.emptyText' | transloco"
          />
        } @else {
          <rt-split kind="panel" [phone]="choice().look === 'table' ? 'side' : 'main'">
            <rt-stage-frame
              [enterLabel]="'stage.enter' | transloco"
              [leaveLabel]="'stage.leave' | transloco"
            >
              <rt-star-chart
                data-testid="sky.stars"
                [sky]="chart"
                [names]="names()"
                [poleName]="poleName()"
                [selected]="selected()"
                [label]="'sky.chartLabel' | transloco"
                [keysLabel]="'sky.keys' | transloco"
                [zoomInLabel]="'fan.zoomIn' | transloco"
                [zoomOutLabel]="'fan.zoomOut' | transloco"
                [wholeLabel]="'fan.seeAll' | transloco"
                [wholeScreenLabel]="'stage.whole' | transloco"
                (choose)="pick($event)"
              >
                <rt-star-legend
                  rtStarLegend
                  [label]="'sky.legend' | transloco"
                  [entries]="legend()"
                />
              </rt-star-chart>
              @if (chosen(); as person) {
                <rt-person-peek
                  data-testid="sky.peek"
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
                  <!-- Whoever exists on this device only has no page. -->
                  @if (personLink(person.id); as link) {
                    <a
                      rt-button
                      variant="primary"
                      data-testid="sky.peek.page"
                      [routerLink]="link"
                      >{{ 'fan.seePerson' | transloco }}</a
                    >
                  }
                  <!-- A star is hard to hit with a finger: from here one goes on to the next. -->
                  @for (step of steps(); track step.id) {
                    <button
                      rt-button
                      type="button"
                      variant="step"
                      [attr.data-testid]="'sky.step.' + step.id"
                      [disabled]="step.star < 0"
                      (click)="pick(step.star)"
                    >
                      {{ step.label | transloco }}
                    </button>
                  }
                </rt-person-peek>
              }
            </rt-stage-frame>
            <app-how-to-read rtSplitSide at="side" page="sky" />
            <rt-person-panel
              rtSplitSide
              data-testid="sky.panel"
              [label]="'person.panel' | transloco"
              [personLabel]="chosen()?.givenName ?? ('person.panelTab' | transloco)"
              [listLabel]="'person.everybody' | transloco"
              [person]="chosen()"
              [nobodyHeading]="'person.nobodyTitle' | transloco"
              [nobodyText]="'sky.nobodyText' | transloco"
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
                      data-testid="sky.panel.page"
                      [routerLink]="link"
                      >{{ 'fan.seePerson' | transloco }}</a
                    >
                  }
                </ng-container>
              }
              @if (choice().look === 'table') {
                <app-sky-table
                  rtPanelList
                  [chart]="chart"
                  [choice]="choice()"
                  (choose)="choose($event)"
                />
              }
            </rt-person-panel>
          </rt-split>
          @if (choice().look === 'chart') {
            <app-how-to-read at="page" page="sky" />
            <rt-stack shown="phone" gap="sm">
              <rt-star-legend [label]="'sky.legend' | transloco" [entries]="marks()" />
              <p rtText="label">{{ 'sky.nameless' | transloco }}</p>
              <rt-stack direction="row">
                <button
                  rt-button
                  type="button"
                  data-testid="sky.toNames"
                  (click)="choose({ look: 'table' })"
                >
                  {{ 'sky.toNames' | transloco }}
                </button>
              </rt-stack>
            </rt-stack>
          }
          <p rtText="label" data-testid="sky.summary">{{ summary() }}</p>
          @if (chart.severalPaths > 0) {
            <p rtText="label" data-testid="sky.several">
              {{ texts.counted('sky.several', chart.severalPaths) }}
            </p>
          }
        }
        @if (store.staleReason(); as reason) {
          <rt-note
            icon="hourglass"
            data-testid="sky.stale"
            [text]="(reason === 'offline' ? 'tree.staleOffline' : 'tree.staleFailed') | transloco"
          />
        }
      </rt-stack>
    } @else {
      <rt-loading-state data-testid="sky.loading" [label]="'sky.loading' | transloco" />
    }
  `,
})
export default class SkyPage {
  protected readonly store = inject(TreeStore)
  protected readonly texts = inject(SkyTexts)
  private readonly router = inject(Router)
  private readonly ofTheDevice = deviceOnlyChoice()
  private readonly drawing = viewChild(RtStarChartComponent)

  // From the query of the address: see `sky_address.ts`.
  readonly look = input<unknown>()
  readonly open = input<unknown>()
  readonly from = input<unknown>()
  readonly pages = input<unknown>()

  protected readonly choice = computed(() =>
    readSkyAddress({
      ...{ look: this.look(), open: this.open(), from: this.from(), pages: this.pages() },
    })
  )

  protected readonly sky = this.store.sky()
  /** The sky before stays until the next one is ready. */
  protected readonly chart = lastValue(this.sky)

  /** A number of the sky on screen: in another one it is somebody else. */
  protected readonly selected = linkedSignal<unknown, number | null>({
    source: () => ({ chart: this.chart(), viewer: this.store.viewer() }),
    computation: () => null,
  })
  private readonly view = this.store.skyStar(() => this.selected())
  private readonly lastStar = lastValue(this.view)
  private readonly star = computed(() => (this.selected() === null ? null : this.lastStar()))
  private readonly person = chosenPerson(() => {
    const id = this.star()?.person.id
    return id === undefined || isDeviceOnly(id) ? null : id
  })
  private readonly answered = computed(() => {
    const star = this.star()
    if (!star) return null
    const { id, living } = star.person
    const person = isDeviceOnly(id) ? this.ofTheDevice(star.person) : this.person()
    if (person?.id !== id) return null
    const remarks = [
      ...(living && !isDeviceOnly(id) && this.store.withholdsLiving()
        ? [this.texts.key('person.livingHidden')]
        : []),
      ...(star.severalPaths ? [this.texts.key('sky.repeated')] : []),
    ]
    return {
      ...person,
      lines: [...person.lines, ...remarks],
      detail: [person.detail, ...remarks].filter((text) => text !== '').join(' · '),
    }
  })
  protected readonly chosen = steadyChoice(
    () => this.selected() !== null,
    () => this.answered()
  )
  protected readonly steps = computed(() => {
    const star = this.star()
    if (!star) return []
    return [
      { id: 'child', star: star.child, label: star.child === 0 ? 'fan.you' : 'sky.towardsYou' },
      { id: 'father', star: star.father, label: 'fan.step.father' },
      { id: 'mother', star: star.mother, label: 'fan.step.mother' },
    ]
  })

  protected readonly oneSide = oneSideNote()
  private readonly viewer = viewerWords()
  /** Somebody who said that they are this person, and not whoever only looks at the tree. */
  private readonly isYou = computed(() => {
    const who = this.store.whoLooks()
    return who === 'you' || who === 'outside'
  })
  protected readonly lead = computed(() => {
    if ((this.chart()?.ancestors ?? 0) === 0 || this.oneSide() !== null) return undefined
    if (this.choice().look === 'table') return this.texts.key('sky.leadTable')
    if (this.isYou()) return this.texts.key('sky.lead')
    const name = this.viewer()?.name
    return name === undefined ? undefined : this.texts.key('sky.leadOther', { name })
  })
  protected readonly poleName = computed(() =>
    this.isYou()
      ? this.texts.key('sky.mark.pole')
      : (shortNames({ name: this.viewer()?.name ?? '', givenName: '' }).at(1) ?? '')
  )

  private readonly tellable = this.store.cardSky()
  protected readonly shareable = computed(() => {
    const sky = this.tellable.hasValue() ? this.tellable.value() : null
    return sky && skyShareCard(sky, this.texts.phrases.language())
  })

  protected readonly names = computed(() =>
    (this.chart()?.constellations ?? []).map((constellation) => ({
      lines: this.texts.constellationLines(constellation),
      ...{ x: constellation.x, y: constellation.y, stars: constellation.stars },
    }))
  )

  protected readonly summary = computed(() => {
    const { ancestors = 0, deepest = 0 } = this.chart() ?? {}
    return [
      this.texts.counted('sky.summary', ancestors),
      this.texts.counted('sky.farthest', deepest),
    ].join(' ')
  })

  protected readonly legend = computed<StarLegendEntry[]>(() => {
    const { legendary = 0, severalPaths = 0 } = this.chart() ?? {}
    const entry = (mark: StarLegendEntry['mark']) => ({
      mark,
      label: this.texts.key(`sky.mark.${mark}`),
    })
    return [
      { ...entry('pole'), label: this.poleName() || this.texts.key('sky.mark.pole') },
      ...[entry('near'), entry('far')],
      ...(legendary > 0 ? [entry('hollow')] : []),
      ...(severalPaths > 0 ? [entry('double')] : []),
    ]
  })

  /** The two marks one meets first, under the drawing of a phone. */
  protected readonly marks = computed<StarLegendEntry[]>(() => {
    const { legendary = 0 } = this.chart() ?? {}
    const cutoff = this.store.legendCutoffYear() ?? DEFAULT_LEGEND_CUTOFF_YEAR
    const year = yearText({ year: cutoff, isEstimate: false }, this.texts.phrases.language())
    return [
      { mark: 'near', label: this.texts.key('sky.person') },
      ...(legendary > 0
        ? [{ mark: 'hollow' as const, label: this.texts.key('sky.legendBefore', { year }) }]
        : []),
    ]
  })

  /** `null` for whoever exists on this device only: they have no page. */
  protected personLink(personId: string): string | null {
    return personPath(this.store.slug() ?? '', personId)
  }

  /** Whoever is pressed is what one looks at next, and no longer the list beside the sky. */
  protected pick(star: number | null): void {
    this.selected.set(star)
    if (star !== null && this.choice().look === 'table') this.choose({ look: 'chart' })
  }

  /** A relative of whoever is chosen: their star, or their page when they are none. */
  protected goTo(personId: string): void {
    const near = this.star()?.near.find(({ id }) => id === personId)
    if (near !== undefined) return this.pick(near.star)
    const page = this.personLink(personId)
    if (page !== null) void this.router.navigateByUrl(page)
  }

  /** Before the sheet goes, and the focus with it. */
  protected dismiss(): void {
    this.drawing()?.focus()
    this.selected.set(null)
  }

  protected choose(change: Partial<SkyChoice>): void {
    void this.router.navigate([], {
      queryParams: skyQuery({ ...this.choice(), ...change }),
      queryParamsHandling: 'merge',
      // Going back leaves the page instead of undoing taps one by one.
      replaceUrl: true,
      scroll: 'manual',
    })
  }
}
