import { ChangeDetectionStrategy, Component } from '@angular/core'
import { RouterOutlet } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { RtPageComponent } from '../../shared/ui/page/page.component'
import { PreferencesComponent } from '../preferences/preferences'

/** Frame of the pages outside a tree: app name, theme and language. */
@Component({
  selector: 'app-shell',
  imports: [PreferencesComponent, RouterOutlet, RtPageComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-page [heading]="'app.name' | transloco">
      <app-preferences rtPageActions scope="shell" />
      <router-outlet />
    </rt-page>
  `,
})
export default class ShellLayout {}
