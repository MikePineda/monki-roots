import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { LanguageService } from '../../core/i18n/language.service'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'

/** The other language, by its own name: one press for whoever cannot read this one. */
@Component({
  selector: 'app-language-switch',
  imports: [RtButtonComponent, RtIconComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      rt-button
      type="button"
      variant="text"
      data-testid="entry.language"
      [attr.lang]="other()"
      (click)="language.choose(other())"
    >
      <rt-icon name="globe" />
      {{ 'entry.language' | transloco }}
    </button>
  `,
})
export class LanguageSwitch {
  protected readonly language = inject(LanguageService)
  protected readonly other = computed(() => (this.language.language() === 'es' ? 'en' : 'es'))
}
