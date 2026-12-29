import { ChangeDetectionStrategy, Component, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { FanChoice, FanLook } from '../../domain/fan/fan_address'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtFanLegendComponent, type FanLegendEntry } from '../../shared/ui/fan/fan-legend.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

/**
 * What the fan has behind "Más opciones", so that the drawing keeps its room: what its
 * colours say and how it is read. On a desktop the colours are said on the drawing too.
 */
@Component({
  selector: 'app-fan-options',
  imports: [
    RtCardComponent,
    RtFanLegendComponent,
    RtListComponent,
    RtListRowComponent,
    RtSegmentedControlComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      @if (canChangeLook()) {
        <!-- A desktop has both at once: the list is a tab beside the drawing. -->
        <rt-stack shown="phone">
          <rt-segmented-control
            testId="fan.view"
            [label]="'fan.view' | transloco"
            [options]="[
              { value: 'chart', label: ('nav.mode.fan' | transloco) },
              { value: 'table', label: ('nav.mode.list' | transloco) },
            ]"
            [value]="choice().look"
            (valueChange)="lookChange.emit($event)"
          />
        </rt-stack>
      }
      <rt-card padding="rows">
        <ul rt-list>
          <li>
            <button
              rt-list-row
              type="button"
              kind="setting"
              icon="palette"
              aria-haspopup="dialog"
              data-testid="fan.colourBy"
              [heading]="'fan.colourBy' | transloco"
              [detail]="'fan.colour.' + choice().colour | transloco"
              (click)="colours.emit()"
            ></button>
          </li>
        </ul>
      </rt-card>
      <rt-card [label]="'fan.howToRead' | transloco">
        <rt-stack gap="sm">
          <rt-fan-legend
            data-testid="fan.legend"
            [label]="'fan.legend' | transloco"
            [entries]="legend()"
            (choose)="country.emit($event)"
          />
          <p rtText="label">{{ 'fan.help' | transloco }}</p>
        </rt-stack>
      </rt-card>
    </rt-stack>
  `,
})
export class FanOptions {
  readonly choice = input.required<FanChoice>()
  /** False on the page that is the list alone. */
  readonly canChangeLook = input(true)
  readonly legend = input.required<readonly FanLegendEntry[]>()
  readonly lookChange = output<FanLook>()
  /** What the fan is coloured by is to be chosen. */
  readonly colours = output<void>()
  /** The code of the one to mark. */
  readonly country = output<string>()
}
