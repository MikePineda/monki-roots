import { ChangeDetectionStrategy, Component } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { PreferencesComponent } from '../../layouts/preferences/preferences'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtColumnsComponent } from '../../shared/ui/columns/columns.component'
import { RtPanelComponent } from '../../shared/ui/panel/panel.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { KitFrame } from './kit_frame'

/**
 * `rt-columns` inside the frame of the app: three groups, two cards, and a list that stays
 * a list (`/__kit/columns`, development only).
 */
@Component({
  selector: 'app-kit-columns',
  imports: [
    KitFrame,
    PreferencesComponent,
    RouterLink,
    RtButtonComponent,
    RtColumnsComponent,
    RtPanelComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-kit-frame>
      <rt-stack>
        <h1 rtText="display">{{ 'kitLayout.columns.title' | transloco }}</h1>
        <p rtText="body" rtTextTone="secondary">{{ 'kitLayout.columns.lead' | transloco }}</p>
        <app-preferences scope="shell" />
        <rt-stack gap="sm">
          <h2 rtText="label">{{ 'kitLayout.columns.groups' | transloco }}</h2>
          <rt-columns data-testid="kitLayout.columns.groups" [count]="3">
            @for (column of three; track column) {
              <rt-panel
                [level]="3"
                [heading]="'kitLayout.columns.column' | transloco: { n: column }"
              >
                <a rt-button variant="text" routerLink="/__kit">
                  {{ 'kitLayout.back' | transloco }}
                </a>
              </rt-panel>
            }
          </rt-columns>
        </rt-stack>
        <rt-stack gap="sm">
          <h2 rtText="label">{{ 'kitLayout.columns.cards' | transloco }}</h2>
          <rt-columns data-testid="kitLayout.columns.cards" gap="cards">
            @for (column of two; track column) {
              <rt-panel
                [level]="3"
                [heading]="'kitLayout.columns.column' | transloco: { n: column }"
              >
                <a rt-button variant="text" routerLink="/__kit">
                  {{ 'kitLayout.back' | transloco }}
                </a>
              </rt-panel>
            }
          </rt-columns>
        </rt-stack>
        <rt-stack gap="sm">
          <h2 rtText="label">{{ 'kitLayout.columns.list' | transloco }}</h2>
          <ul rt-columns data-testid="kitLayout.columns.list" gap="cards" [count]="3">
            @for (column of three; track column) {
              <li>
                <rt-panel
                  [level]="3"
                  [heading]="'kitLayout.columns.column' | transloco: { n: column }"
                />
              </li>
            }
          </ul>
        </rt-stack>
      </rt-stack>
    </app-kit-frame>
  `,
})
export default class ColumnsPage {
  protected readonly three = [1, 2, 3]
  protected readonly two = [1, 2]
}
