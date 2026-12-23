import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  resource,
  viewChild,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import type { OriginsPeriod } from '../../core/tree/tree_view_models'
import { WorldMapClient } from '../../core/world/world_map.client'
import { numberText } from '../../domain/number_text'
import {
  classRange,
  countryClass,
  moveClass,
  type CountryClass,
} from '../../domain/origins/country_class'
import { bornIn, isGuess } from '../../domain/origins/origin_counts'
import type { OriginsLayer } from '../../domain/origins/origins_address'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import {
  RtWorldMapLegendComponent,
  type MapLegendEntry,
} from '../../shared/ui/world-map/world-map-legend.component'
import {
  RtWorldMapComponent,
  type MapLine,
  type MapShade,
} from '../../shared/ui/world-map/world-map.component'

/** More lines than this hide the map; the table has them all. */
export const DRAWN_MOVES = 12
const CLASSES = [1, 2, 3, 4] as const

/** The countries of one stretch of time on the map, with what the shades mean. */
@Component({
  selector: 'app-origins-drawing',
  imports: [
    RtButtonComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtStackComponent,
    RtWorldMapComponent,
    RtWorldMapLegendComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (world.hasValue()) {
      <rt-stack gap="sm">
        <rt-world-map
          data-testid="map.world"
          [world]="world.value()"
          [shades]="shades()"
          [lines]="lines()"
          [frame]="frame()"
          [selected]="selected()"
          [label]="'map.drawing' | transloco"
          [keysLabel]="'map.keys' | transloco"
          [zoomInLabel]="'fan.zoomIn' | transloco"
          [zoomOutLabel]="'fan.zoomOut' | transloco"
          [fitLabel]="'map.fit' | transloco"
          [wholeLabel]="'map.whole' | transloco"
          (choose)="choose.emit($event)"
        />
        <rt-world-map-legend [label]="'map.legend' | transloco" [entries]="legend()" />
      </rt-stack>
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
  `,
})
export class OriginsDrawing {
  private readonly texts = inject(PhraseTexts)
  private readonly client = inject(WorldMapClient)

  readonly period = input.required<OriginsPeriod>()
  /** The countries of the first view: those of every century, so that sliding moves nothing. */
  readonly frame = input.required<readonly string[]>()
  readonly layer = input.required<OriginsLayer>()
  readonly selected = input.required<string | null>()
  readonly choose = output<string | null>()

  private readonly map = viewChild(RtWorldMapComponent)

  protected readonly world = resource({ loader: () => this.client.load() })

  /** Most births first, as the counts come. */
  protected readonly shades = computed<MapShade[]>(() =>
    this.period().countries.map((country) => ({
      code: country.countryCode,
      tone: isGuess(country) ? 'guess' : `class-${countryClass(bornIn(country))!}`,
    }))
  )
  protected readonly lines = computed<MapLine[]>(() =>
    this.layer() === 'births'
      ? []
      : this.period()
          .moves.slice(0, DRAWN_MOVES)
          .map(({ from, to, count }) => ({ from, to, weight: moveClass(count) }))
  )
  protected readonly legend = computed<MapLegendEntry[]>(() => [
    ...CLASSES.map((step) => ({
      ...{ id: `class-${step}`, tone: `class-${step}` as const },
      label: this.births(step),
    })),
    { id: 'guess', tone: 'guess', label: this.texts.key('map.guess') },
    ...(this.layer() === 'births'
      ? []
      : ([1, 2, 3] as const).map((weight) => ({
          ...{ id: `move-${weight}`, weight },
          label: this.moves(weight),
        }))),
  ])

  /** For a page that took away what had the focus. */
  focus(): void {
    this.map()?.focus()
  }

  private births(step: CountryClass): string {
    const { from, to } = classRange(step)
    return to === null
      ? this.texts.key('map.classOrMore', { from: this.number(from) })
      : this.texts.key('map.class', { from: this.number(from), to: this.number(to) })
  }

  private moves(weight: 1 | 2 | 3): string {
    const { from, to } = classRange(weight)
    return weight === 3 || to === null
      ? this.texts.key('map.movesOrMore', { from: this.number(from) })
      : this.texts.key('map.movesClass', { from: this.number(from), to: this.number(to) })
  }

  private number(value: number): string {
    return numberText(value, this.texts.language())
  }
}
