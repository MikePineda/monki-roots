import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  resource,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { prefersReducedMotion } from '../../core/motion_preference'
import type { JourneyStep } from '../../core/tree/tree_view_models'
import { WorldMapClient } from '../../core/world/world_map.client'
import { dotSize } from '../../domain/journey/dot_size'
import { countryTone, type CountryTone } from '../../domain/journey/journey_colours'
import { projected } from '../../domain/origins/map_projection'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import {
  RtJourneyLegendComponent,
  type JourneyLegendEntry,
} from '../../shared/ui/journey/journey-legend.component'
import {
  RtJourneyMapComponent,
  type JourneyDot,
  type JourneyLine,
} from '../../shared/ui/journey/journey-map.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { JourneyTexts } from './journey_texts'

const TONES: readonly CountryTone[] = [1, 2, 3, 4, 5, 'other']

/** Where the persons of a step were born, those of the step before, and the lines between. */
@Component({
  selector: 'app-journey-drawing',
  imports: [
    RtButtonComponent,
    RtJourneyLegendComponent,
    RtJourneyMapComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (world.hasValue()) {
      <rt-stack gap="sm">
        <rt-journey-map
          data-testid="journey.map"
          [world]="world.value()"
          [dots]="dots()"
          [before]="before()"
          [lines]="lines()"
          [still]="isStill()"
          [label]="'journey.mapLabel' | transloco"
        />
        <rt-journey-legend [label]="'journey.legend' | transloco" [entries]="legend()" />
        @for (remark of remarks(); track remark) {
          <p rtText="label" data-testid="journey.remark">{{ remark }}</p>
        }
      </rt-stack>
    } @else if (world.error()) {
      <rt-stack gap="sm">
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
      </rt-stack>
    } @else {
      <rt-loading-state [label]="'map.loadingWorld' | transloco" />
    }
  `,
})
export class JourneyDrawing {
  private readonly texts = inject(JourneyTexts)
  private readonly client = inject(WorldMapClient)

  readonly step = input.required<JourneyStep>()
  /** Of the whole journey, most ancestors first: they give the colours. */
  readonly countryCodes = input.required<readonly string[]>()

  protected readonly world = resource({ loader: () => this.client.load() })
  protected readonly isStill = prefersReducedMotion()

  protected readonly dots = computed<JourneyDot[]>(() =>
    this.step().places.map(({ lat, lng, countryCode, count }) => ({
      point: projected(lat, lng),
      tone: countryTone(this.countryCodes(), countryCode),
      size: dotSize(count),
    }))
  )
  protected readonly before = computed(() =>
    this.step().before.map(({ lat, lng }) => projected(lat, lng))
  )
  protected readonly lines = computed<JourneyLine[]>(() =>
    this.step().routes.map(({ from, to, count }) => ({
      ...{ from: projected(from.lat, from.lng), to: projected(to.lat, to.lng) },
      weight: dotSize(count),
    }))
  )

  /** Only what is drawn. */
  protected readonly legend = computed<JourneyLegendEntry[]>(() => {
    const drawn = new Set(this.dots().map(({ tone }) => tone))
    return [
      ...TONES.filter((tone) => drawn.has(tone)).map((tone) => ({
        ...{ mark: tone, label: this.toneName(tone) },
      })),
      ...(this.before().length > 0
        ? [{ mark: 'before' as const, label: this.texts.key('journey.mark.before') }]
        : []),
      ...(this.lines().length > 0
        ? [{ mark: 'route' as const, label: this.texts.key('journey.mark.route') }]
        : []),
    ]
  })

  /** What the map leaves out. */
  protected readonly remarks = computed(() => {
    const { withoutPoint, routes, crossings } = this.step()
    const drawn = routes.reduce((sum, { count }) => sum + count, 0)
    return [
      ...(withoutPoint > 0 ? [this.texts.counted('journey.withoutPoint', withoutPoint)] : []),
      ...(drawn < crossings
        ? [
            this.texts.key('journey.someRoutes', {
              drawn: this.texts.number(drawn),
              crossings: this.texts.number(crossings),
            }),
          ]
        : []),
    ]
  })

  private toneName(tone: CountryTone): string {
    return tone === 'other'
      ? this.texts.key('journey.mark.other')
      : this.texts.country(this.countryCodes()[tone - 1])
  }
}
