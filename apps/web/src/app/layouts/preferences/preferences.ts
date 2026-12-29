import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { LanguageService } from '../../core/i18n/language.service'
import { ThemeService } from '../../core/theme/theme.service'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

/**
 * Theme and language: listed with their names, or without them, side by side where a
 * desktop has the room and one under the other on a phone, each as wide as the page.
 */
@Component({
  selector: 'app-preferences',
  imports: [RtSegmentedControlComponent, RtStackComponent, RtTextDirective, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack [direction]="listed() ? 'column' : 'row-from-desktop'" [gap]="listed() ? 'md' : 'sm'">
      <rt-stack gap="sm">
        @if (listed()) {
          <span rtText="label" aria-hidden="true">{{ 'theme.label' | transloco }}</span>
        }
        <rt-segmented-control
          [testId]="themeId()"
          [label]="'theme.label' | transloco"
          [options]="[
            { value: 'light', label: ('theme.light' | transloco) },
            { value: 'dark', label: ('theme.dark' | transloco) },
            { value: 'system', label: ('theme.system' | transloco) },
          ]"
          [value]="theme.theme()"
          (valueChange)="theme.choose($event)"
        />
      </rt-stack>
      <rt-stack gap="sm">
        @if (listed()) {
          <span rtText="label" aria-hidden="true">{{ 'language.label' | transloco }}</span>
        }
        <rt-segmented-control
          [testId]="languageId()"
          [label]="'language.label' | transloco"
          [options]="[
            { value: 'es', label: ('language.es' | transloco), lang: 'es' },
            { value: 'en', label: ('language.en' | transloco), lang: 'en' },
          ]"
          [value]="language.language()"
          (valueChange)="language.choose($event)"
        />
      </rt-stack>
    </rt-stack>
  `,
})
export class PreferencesComponent {
  protected readonly theme = inject(ThemeService)
  protected readonly language = inject(LanguageService)

  /** Names the test ids: `shell.theme.dark`. */
  readonly scope = input.required<string>()
  readonly listed = input(false)

  protected readonly themeId = computed(() => `${this.scope()}.theme`)
  protected readonly languageId = computed(() => `${this.scope()}.language`)
}
