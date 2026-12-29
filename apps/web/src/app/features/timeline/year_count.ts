import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import type { AlivePage } from '../../core/tree/tree_view_models'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { yearText } from '../../domain/year_text'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

/** The finding of the year on screen: how many ancestors were alive then. */
@Component({
  selector: 'app-year-count',
  imports: [RtTextDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p #count rtText="lead" tabindex="-1" aria-live="polite" data-testid="timeline.count">
      {{ sentence() }}
    </p>
  `,
})
export class YearCount {
  private readonly texts = inject(PhraseTexts)
  private readonly count = viewChild.required<ElementRef<HTMLElement>>('count')

  readonly answer = input.required<AlivePage>()

  protected readonly sentence = computed(() => {
    const { year, total } = this.answer()
    const params = { year: this.year(year), count: this.number(total) }
    return total === 0
      ? this.texts.key('timeline.nobody', params)
      : this.texts.key(pluralKey('timeline.alive', total, this.texts.language()), params)
  })
  /** Brings the reader here, from a chart below. */
  focus(): void {
    this.count().nativeElement.focus()
  }

  private year(year: number): string {
    return yearText({ year, isEstimate: false }, this.texts.language())
  }

  private number(value: number): string {
    return numberText(value, this.texts.language())
  }
}
