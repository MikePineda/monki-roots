import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core'
import { Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { skyShareCard } from '../../domain/sharing/sky_share_card'
import { readSkyAddress, skyQuery, type SkyChoice } from '../../domain/sky/sky_address'
import { BackButton } from '../../layouts/people/back_button'
import { ShareButton } from '../../layouts/sharing/share_button'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtFanDockComponent } from '../../shared/ui/fan/fan-dock.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtStageFrameComponent } from '../../shared/ui/stage-frame/stage-frame.component'
import { RtStarChartComponent } from '../../shared/ui/star-chart/star-chart.component'
import {
  RtStarLegendComponent,
  type StarLegendEntry,
} from '../../shared/ui/star-chart/star-legend.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { SkyTable } from './sky_table'
import { SkyTexts } from './sky_texts'
import { StarSelection } from './star_selection'

/**
 * Every known ancestor at once, each one a star: `/t/:slug/carta-celeste`. The viewer is
 * the pole. What the table shows is in the address; the selected star is only here.
 */
@Component({
  selector: 'app-sky',
  imports: [
    BackButton,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtFanDockComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtSegmentedControlComponent,
    RtStackComponent,
    RtStageFrameComponent,
    RtStarChartComponent,
    RtStarLegendComponent,
    RtTextDirective,
    ShareButton,
    SkyTable,
    StarSelection,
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
      <rt-stack gap="sm">
        <app-back-button />
        <h1 rtText="display">{{ 'sky.title' | transloco }}</h1>
        @if (chart.ancestors === 0) {
          <rt-empty-state
            data-testid="sky.empty"
            [heading]="'sky.emptyTitle' | transloco"
            [text]="'sky.emptyText' | transloco"
          />
        } @else {
          <p rtText="body" data-testid="sky.summary">{{ summary() }}</p>
          <rt-segmented-control
            testId="sky.view"
            [label]="'fan.view' | transloco"
            [options]="[
              { value: 'chart', label: ('sky.chart' | transloco) },
              { value: 'table', label: ('fan.table' | transloco) },
            ]"
            [value]="choice().look"
            (valueChange)="choose({ look: $event })"
          />
          @if (choice().look === 'chart') {
            <rt-stage-frame
              [enterLabel]="'stage.enter' | transloco"
              [leaveLabel]="'stage.leave' | transloco"
            >
              <rt-star-chart
                data-testid="sky.stars"
                [sky]="chart"
                [names]="names()"
                [selected]="selected()"
                [label]="'sky.chartLabel' | transloco"
                [keysLabel]="'sky.keys' | transloco"
                [zoomInLabel]="'fan.zoomIn' | transloco"
                [zoomOutLabel]="'fan.zoomOut' | transloco"
                [wholeLabel]="'sky.whole' | transloco"
                (choose)="selected.set($event)"
              />
              @if (star(); as star) {
                <rt-fan-dock>
                  <app-star-selection
                    [star]="star"
                    [slug]="store.slug() ?? ''"
                    (walk)="selected.set($event)"
                    (dismiss)="dismiss()"
                  />
                </rt-fan-dock>
              }
            </rt-stage-frame>
            <rt-star-legend [label]="'sky.legend' | transloco" [entries]="legend()" />
            <p rtText="label">{{ 'sky.help' | transloco }}</p>
          }
          @if (chart.severalPaths > 0) {
            <p rtText="label" data-testid="sky.several">
              {{ texts.counted('sky.several', chart.severalPaths) }}
            </p>
          }
          @if (shareable(); as card) {
            <rt-stack direction="row">
              <app-share-button data-testid="sky.share" [card]="card" />
            </rt-stack>
          }
          @if (choice().look === 'table') {
            <app-sky-table [chart]="chart" [choice]="choice()" (choose)="choose($event)" />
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
  protected readonly star = computed(() => (this.selected() === null ? null : this.lastStar()))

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
      ...[entry('pole'), entry('near'), entry('far')],
      ...(legendary > 0 ? [entry('hollow')] : []),
      ...(severalPaths > 0 ? [entry('double')] : []),
    ]
  })

  /** Before the panel goes, and the focus with it. */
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
