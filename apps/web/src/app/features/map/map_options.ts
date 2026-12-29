import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import type { OriginsChoice } from '../../domain/origins/origins_address'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import {
  RtWorldMapLegendComponent,
  type MapLegendEntry,
} from '../../shared/ui/world-map/world-map-legend.component'

/** What the map has behind "Más opciones", so that the drawing keeps its room. */
@Component({
  selector: 'app-map-options',
  imports: [
    RtCardComponent,
    RtSegmentedControlComponent,
    RtStackComponent,
    RtTextDirective,
    RtWorldMapLegendComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      @if (canChangeLook()) {
        <!-- A desktop has both at once: the countries are beside the map. -->
        <rt-stack shown="phone">
          <rt-segmented-control
            testId="map.look"
            [label]="'fan.view' | transloco"
            [options]="looks()"
            [value]="choice().look"
            (valueChange)="lookChange.emit($event)"
          />
        </rt-stack>
      }
      <rt-segmented-control
        testId="map.layer"
        [label]="'map.layerLabel' | transloco"
        [options]="layers()"
        [value]="choice().layer"
        (valueChange)="layerChange.emit($event)"
      />
      <rt-card [label]="'map.howToRead' | transloco">
        <rt-stack gap="sm">
          <rt-world-map-legend [label]="'map.legend' | transloco" [entries]="legend()" />
          <p rtText="label">{{ 'map.help' | transloco }}</p>
        </rt-stack>
      </rt-card>
    </rt-stack>
  `,
})
export class MapOptions {
  private readonly texts = inject(PhraseTexts)

  readonly choice = input.required<OriginsChoice>()
  /** False on the page that is the countries alone. */
  readonly canChangeLook = input(true)
  readonly legend = input.required<readonly MapLegendEntry[]>()
  readonly lookChange = output<OriginsChoice['look']>()
  readonly layerChange = output<OriginsChoice['layer']>()

  protected readonly looks = computed(() => [
    { value: 'chart' as const, label: this.texts.key('nav.mode.map') },
    { value: 'table' as const, label: this.texts.key('nav.mode.countries') },
  ])
  protected readonly layers = computed(() => [
    { value: 'births' as const, label: this.texts.key('map.layer.births') },
    { value: 'moves' as const, label: this.texts.key('map.layer.moves') },
  ])
}
