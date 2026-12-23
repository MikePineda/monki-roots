import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
import { RouterOutlet } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { LanguageService } from '../../core/i18n/language.service'
import { ThemeService } from '../../core/theme/theme.service'
import { LANGUAGES } from '../../domain/language'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtPageComponent } from '../../shared/ui/page/page.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'

/** Frame of every page: app name, theme and language. */
@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RtButtonComponent,
    RtIconComponent,
    RtPageComponent,
    RtStackComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-page [heading]="'app.name' | transloco">
      <rt-stack rtPageActions direction="row">
        <rt-stack
          direction="row"
          gap="sm"
          role="group"
          data-testid="shell.theme"
          [attr.aria-label]="'theme.label' | transloco"
        >
          @for (option of themes; track option.theme) {
            <button
              rt-button
              type="button"
              [pressed]="theme.theme() === option.theme"
              [attr.data-testid]="'shell.theme.' + option.theme"
              (click)="theme.choose(option.theme)"
            >
              <rt-icon [name]="option.icon" [label]="'theme.' + option.theme | transloco" />
            </button>
          }
        </rt-stack>
        <rt-stack
          direction="row"
          gap="sm"
          role="group"
          data-testid="shell.language"
          [attr.aria-label]="'language.label' | transloco"
        >
          @for (option of languages; track option) {
            <button
              rt-button
              type="button"
              [pressed]="language.language() === option"
              [attr.lang]="option"
              [attr.data-testid]="'shell.language.' + option"
              (click)="language.choose(option)"
            >
              {{ 'language.' + option | transloco }}
            </button>
          }
        </rt-stack>
      </rt-stack>
      <router-outlet />
    </rt-page>
  `,
})
export default class ShellLayout {
  protected readonly theme = inject(ThemeService)
  protected readonly language = inject(LanguageService)

  protected readonly themes = [
    { theme: 'light', icon: 'sun' },
    { theme: 'dark', icon: 'moon' },
    { theme: 'system', icon: 'monitor' },
  ] as const
  protected readonly languages = LANGUAGES
}
