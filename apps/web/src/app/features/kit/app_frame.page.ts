import { ChangeDetectionStrategy, Component } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { PreferencesComponent } from '../../layouts/preferences/preferences'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtPanelComponent } from '../../shared/ui/panel/panel.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { KitFrame } from './kit_frame'

/**
 * `rt-app-frame` with something in each region, and a page long enough to scroll under the
 * top line and the navigation (`/__kit/app-frame`, development only).
 */
@Component({
  selector: 'app-kit-app-frame',
  imports: [
    KitFrame,
    PreferencesComponent,
    RouterLink,
    RtListComponent,
    RtListRowComponent,
    RtPanelComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-kit-frame>
      <rt-stack fill>
        <h1 rtText="display">{{ 'kitLayout.appFrame.title' | transloco }}</h1>
        <p rtText="body" rtTextTone="secondary">{{ 'kitLayout.appFrame.lead' | transloco }}</p>
        <app-preferences scope="shell" />
        <rt-panel data-testid="kitLayout.content" [heading]="'kitLayout.content' | transloco">
          <ul rt-list>
            @for (row of rows; track row) {
              <li>
                <a
                  rt-list-row
                  routerLink="/__kit"
                  [heading]="'kitLayout.row' | transloco: { n: row }"
                ></a>
              </li>
            }
          </ul>
        </rt-panel>
      </rt-stack>
    </app-kit-frame>
  `,
})
export default class AppFramePage {
  /** More than a window holds, so that the page scrolls. */
  protected readonly rows = Array.from({ length: 16 }, (_, at) => at + 1)
}
