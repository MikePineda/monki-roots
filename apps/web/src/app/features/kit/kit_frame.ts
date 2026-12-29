import { ChangeDetectionStrategy, Component } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { RtAppFrameComponent } from '../../shared/ui/app-frame/app-frame.component'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtPanelComponent } from '../../shared/ui/panel/panel.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

/**
 * `rt-app-frame` as the kit shows it: each region says its name and has a way back to the
 * kit, so that the keyboard has a stop in every one. The page is what it is given.
 */
@Component({
  selector: 'app-kit-frame',
  imports: [
    RouterLink,
    RtAppFrameComponent,
    RtButtonComponent,
    RtIconComponent,
    RtPanelComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-app-frame [skipLabel]="'kitLayout.skip' | transloco">
      <rt-panel rtFrameRail data-testid="kitLayout.rail" [heading]="'kitLayout.rail' | transloco">
        <a rt-button variant="icon" routerLink="/__kit">
          <rt-icon name="arrow-left" [label]="'kitLayout.back' | transloco" />
        </a>
      </rt-panel>
      <rt-stack rtFrameTopLine direction="row" gap="sm" data-testid="kitLayout.topLine">
        <p rtText="label">{{ 'kitLayout.topLine' | transloco }}</p>
        <a rt-button variant="text" routerLink="/__kit">{{ 'kitLayout.back' | transloco }}</a>
      </rt-stack>
      <ng-content />
      <rt-panel rtFrameNav data-testid="kitLayout.nav" [heading]="'kitLayout.nav' | transloco">
        <a rt-button rtPanelAction variant="text" routerLink="/__kit">
          {{ 'kitLayout.back' | transloco }}
        </a>
      </rt-panel>
    </rt-app-frame>
  `,
})
export class KitFrame {}
