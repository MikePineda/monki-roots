import { ChangeDetectionStrategy, Component, input, model } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtSwitchComponent } from '../../shared/ui/switch/switch.component'

/**
 * In "Más opciones": the charts of the page as tables. A desktop has both at once, and no
 * need of it, except where a page says that one is too long to stand twice (`always`).
 */
@Component({
  selector: 'app-chart-as-table',
  imports: [RtCardComponent, RtStackComponent, RtSwitchComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack [shown]="always() ? 'always' : 'phone'">
      <rt-card padding="rows">
        <rt-switch
          testId="charts.asTable"
          [label]="'reading.asTable' | transloco"
          [(checked)]="asTable"
        />
      </rt-card>
    </rt-stack>
  `,
})
export class ChartAsTable {
  readonly asTable = model.required<boolean>()
  readonly always = input(false)
}
