import { ChangeDetectionStrategy, Component, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { FamilyTreeChoice } from '../../domain/family_tree/family_tree_address'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import type { RtFamilyTreeComponent } from '../../shared/ui/family-tree/family-tree.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

/**
 * What the tree has behind "Más opciones", so that the drawing keeps its room: the drawing or
 * the list, how near it is, where to go in it and how it is read.
 */
@Component({
  selector: 'app-family-tree-options',
  imports: [
    RtButtonComponent,
    RtCardComponent,
    RtIconComponent,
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
      <!-- A desktop has both at once: the list is a tab beside the drawing. -->
      <rt-stack shown="phone">
        <rt-segmented-control
          testId="familyTree.view"
          [label]="'fan.view' | transloco"
          [options]="[
            { value: 'chart', label: ('familyTree.chart' | transloco) },
            { value: 'table', label: ('fan.table' | transloco) },
          ]"
          [value]="look()"
          (valueChange)="lookChange.emit($event)"
        />
      </rt-stack>
      @if (chart(); as chart) {
        <rt-stack gap="sm">
          <p rtText="label" id="family-tree-size">{{ 'familyTree.size' | transloco }}</p>
          <rt-stack direction="row" gap="sm" role="group" aria-labelledby="family-tree-size">
            <button
              rt-button
              type="button"
              variant="step"
              data-testid="familyTree.options.zoomOut"
              (click)="chart.zoomOut()"
            >
              <rt-icon name="minus" />
              {{ 'fan.zoomOut' | transloco }}
            </button>
            <button
              rt-button
              type="button"
              variant="step"
              data-testid="familyTree.options.zoomIn"
              (click)="chart.zoomIn()"
            >
              <rt-icon name="plus" />
              {{ 'fan.zoomIn' | transloco }}
            </button>
          </rt-stack>
        </rt-stack>
        <rt-card padding="rows">
          <ul rt-list>
            <li>
              <button
                rt-list-row
                type="button"
                kind="setting"
                icon="square-square"
                data-testid="familyTree.options.whole"
                [heading]="'familyTree.whole' | transloco"
                (click)="chart.showWhole()"
              ></button>
            </li>
            <li>
              <button
                rt-list-row
                type="button"
                kind="setting"
                icon="target"
                data-testid="familyTree.options.toFocus"
                [heading]="'familyTree.toFocus' | transloco"
                (click)="chart.showFocus()"
              ></button>
            </li>
            <!-- It stays with nothing left to open: whoever pressed it last is on it. -->
            <li>
              <button
                rt-list-row
                type="button"
                kind="setting"
                icon="arrow-up"
                data-testid="familyTree.options.grow"
                [heading]="'familyTree.grow' | transloco"
                [detail]="chart.canGrow() ? undefined : ('familyTree.allOpen' | transloco)"
                (click)="chart.openHigher()"
              ></button>
            </li>
          </ul>
        </rt-card>
        <p rtText="label" data-testid="familyTree.help">{{ 'familyTree.help' | transloco }}</p>
      }
    </rt-stack>
  `,
})
export class FamilyTreeOptions {
  readonly look = input.required<FamilyTreeChoice['look']>()
  /** The drawing they act on; `undefined` while the page shows none. */
  readonly chart = input<RtFamilyTreeComponent>()
  readonly lookChange = output<FamilyTreeChoice['look']>()
}
