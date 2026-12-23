import { ChangeDetectionStrategy, Component } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { ICON_NAMES } from '../../shared/ui/icon/icon-names'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { RtThemeFrameComponent } from '../../shared/ui/theme-frame/theme-frame.component'

/** Every ui-kit primitive in both themes (`/__kit`, development only). */
@Component({
  selector: 'app-kit',
  imports: [
    RtButtonComponent,
    RtIconComponent,
    RtStackComponent,
    RtTextDirective,
    RtThemeFrameComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack>
      <h2 rtText="heading">{{ 'kit.title' | transloco }}</h2>
      @for (theme of themes; track theme) {
        <rt-theme-frame [theme]="theme">
          <rt-stack>
            <h3 rtText="heading">{{ 'theme.' + theme | transloco }}</h3>
            <p rtText="muted">{{ 'kit.buttons' | transloco }}</p>
            <rt-stack direction="row" gap="sm">
              <button rt-button type="button" variant="primary">
                {{ 'kit.primary' | transloco }}
              </button>
              <button rt-button type="button">{{ 'kit.secondary' | transloco }}</button>
              <button rt-button type="button" [pressed]="true">
                {{ 'kit.pressed' | transloco }}
              </button>
              <button rt-button type="button" disabled>{{ 'kit.disabled' | transloco }}</button>
            </rt-stack>
            <p rtText="muted">{{ 'kit.icons' | transloco }}</p>
            <rt-stack direction="row">
              @for (icon of icons; track icon) {
                <rt-icon [name]="icon" [label]="icon" />
              }
            </rt-stack>
            <p rtText="muted">{{ 'kit.text' | transloco }}</p>
            <p rtText="body">{{ 'kit.sample' | transloco }}</p>
            <p rtText="muted">{{ 'kit.muted' | transloco }}</p>
            <p rtText="critical">{{ 'kit.critical' | transloco }}</p>
          </rt-stack>
        </rt-theme-frame>
      }
    </rt-stack>
  `,
})
export default class KitPage {
  protected readonly themes = ['light', 'dark'] as const
  protected readonly icons = ICON_NAMES
}
