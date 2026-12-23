import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
import { RouterOutlet } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { LanguageService } from '../../core/i18n/language.service'
import { ThemeService } from '../../core/theme/theme.service'
import { RtPageComponent } from '../../shared/ui/page/page.component'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'

/** Frame of every page: app name, theme and language. */
@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RtPageComponent,
    RtSegmentedControlComponent,
    RtStackComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-page [heading]="'app.name' | transloco">
      <rt-stack rtPageActions direction="row" gap="sm">
        <rt-segmented-control
          testId="shell.theme"
          [label]="'theme.label' | transloco"
          [options]="[
            { value: 'light', label: ('theme.light' | transloco) },
            { value: 'dark', label: ('theme.dark' | transloco) },
            { value: 'system', label: ('theme.system' | transloco) },
          ]"
          [value]="theme.theme()"
          (valueChange)="theme.choose($event)"
        />
        <rt-segmented-control
          testId="shell.language"
          [label]="'language.label' | transloco"
          [options]="[
            { value: 'es', label: ('language.es' | transloco), lang: 'es' },
            { value: 'en', label: ('language.en' | transloco), lang: 'en' },
          ]"
          [value]="language.language()"
          (valueChange)="language.choose($event)"
        />
      </rt-stack>
      <router-outlet />
    </rt-page>
  `,
})
export default class ShellLayout {
  protected readonly theme = inject(ThemeService)
  protected readonly language = inject(LanguageService)
}
