import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { LanguageService } from '../../core/i18n/language.service'
import type { SurnameCount } from '../../core/tree/tree_view_models'
import { numberText } from '../../domain/number_text'
import { RtPersonChipComponent } from '../../shared/ui/person-chip/person-chip.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'

/** Surnames to search with one tap, each with how many carry it. */
@Component({
  selector: 'app-surname-chips',
  imports: [RtPersonChipComponent, RtStackComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack direction="row" gap="sm">
      @for (chip of chips(); track chip.surname) {
        <button
          rt-person-chip
          type="button"
          data-testid="search.surname"
          [name]="chip.surname"
          [years]="chip.count"
          (click)="look.emit(chip.surname)"
        ></button>
      }
    </rt-stack>
  `,
})
export class SurnameChips {
  private readonly language = inject(LanguageService).language

  readonly surnames = input.required<readonly SurnameCount[]>()
  readonly look = output<string>()

  protected readonly chips = computed(() =>
    this.surnames().map(({ surname, count }) => ({
      surname,
      count: numberText(count, this.language()),
    }))
  )
}
