import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { EstimatedYear } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { fromScale, toScale } from '../../domain/timeline/year_scale'
import { yearText } from '../../domain/year_text'
import { RtYearSliderComponent } from '../../shared/ui/year-slider/year-slider.component'

const STEPS = [-10, 10]

/** Slides over the years of the timeline, or moves ten at a time; the arrow keys go year by year. */
@Component({
  selector: 'app-year-chooser',
  imports: [RtYearSliderComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-year-slider
      data-testid="timeline.slider"
      [label]="'timeline.year' | transloco"
      [min]="min()"
      [max]="max()"
      [position]="position()"
      [text]="text(year())"
      [minText]="minText()"
      [maxText]="'timeline.today' | transloco"
      [stepsLabel]="'timeline.steps' | transloco"
      [steps]="steps()"
      (positionChange)="go($event)"
    />
  `,
})
export class YearChooser {
  private readonly texts = inject(PhraseTexts)

  readonly year = input.required<number>()
  /** The first year of the timeline. */
  readonly since = input.required<EstimatedYear>()
  /** The last one: this year. */
  readonly until = input.required<number>()
  readonly yearChange = output<number>()

  // The slider moves over an unbroken scale: there is no year 0.
  protected readonly min = computed(() => toScale(this.since().year))
  protected readonly max = computed(() => toScale(this.until()))
  protected readonly position = computed(() => toScale(this.year()))
  protected readonly minText = computed(() => yearText(this.since(), this.texts.language()))

  protected readonly steps = computed(() =>
    STEPS.map((years) => {
      const count = numberText(Math.abs(years), this.texts.language())
      const key = years < 0 ? 'timeline.earlier' : 'timeline.later'
      return {
        years,
        label: `${years < 0 ? '−' : '+'}${count}`,
        name: this.texts.key(pluralKey(key, Math.abs(years), this.texts.language()), { count }),
      }
    })
  )

  protected go(position: number): void {
    this.yearChange.emit(fromScale(position))
  }

  protected text(year: number): string {
    return yearText({ year, isEstimate: false }, this.texts.language())
  }
}
