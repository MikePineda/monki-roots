import { ChangeDetectionStrategy, Component, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { SkyChoice } from '../../domain/sky/sky_address'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import {
  RtStarLegendComponent,
  type StarLegendEntry,
} from '../../shared/ui/star-chart/star-legend.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

/** What the sky has behind "Más opciones", so that the drawing keeps its room. */
@Component({
  selector: 'app-sky-options',
  imports: [
    RtCardComponent,
    RtSegmentedControlComponent,
    RtStackComponent,
    RtStarLegendComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      <!-- A desktop has both at once: the list is a tab beside the drawing. -->
      <rt-stack shown="phone">
        <rt-segmented-control
          testId="sky.view"
          [label]="'fan.view' | transloco"
          [options]="[
            { value: 'chart', label: ('nav.mode.sky' | transloco) },
            { value: 'table', label: ('nav.mode.list' | transloco) },
          ]"
          [value]="look()"
          (valueChange)="lookChange.emit($event)"
        />
      </rt-stack>
      <rt-card [label]="'sky.howToRead' | transloco">
        <rt-stack gap="sm">
          <rt-star-legend [label]="'sky.legend' | transloco" [entries]="legend()" />
          <p rtText="label">{{ 'sky.help' | transloco }}</p>
        </rt-stack>
      </rt-card>
    </rt-stack>
  `,
})
export class SkyOptions {
  readonly look = input.required<SkyChoice['look']>()
  readonly legend = input.required<readonly StarLegendEntry[]>()
  readonly lookChange = output<SkyChoice['look']>()
}
