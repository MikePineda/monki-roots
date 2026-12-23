import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { EstimatedYear } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import type { HistoryEvent } from '../../domain/history/history_event'
import { typedYear } from '../../domain/timeline/typed_year'
import { momentsToVisit } from '../../domain/timeline/moments'
import { yearText } from '../../domain/year_text'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { RtTextFieldComponent } from '../../shared/ui/text-field/text-field.component'

/** Goes straight to a year: a moment everybody knows, or one written down. */
@Component({
  selector: 'app-year-jumps',
  imports: [
    RtButtonComponent,
    RtStackComponent,
    RtTextDirective,
    RtTextFieldComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack>
      <form novalidate (submit)="write($event)">
        <rt-text-field
          data-testid="timeline.field"
          [label]="'timeline.write' | transloco"
          [hint]="hasBothEras() ? ('timeline.writeHint' | transloco) : undefined"
          [numeric]="!hasBothEras()"
          [submitLabel]="'timeline.go' | transloco"
          [error]="error()"
          [value]="typed()"
          (valueChange)="type($event)"
        />
      </form>
      @if (moments().length > 0) {
        <rt-stack gap="sm">
          <p rtText="label">{{ 'timeline.moments' | transloco }}</p>
          <rt-stack
            gap="sm"
            direction="row"
            role="group"
            data-testid="timeline.moments"
            [attr.aria-label]="'timeline.moments' | transloco"
          >
            @for (moment of moments(); track moment.id) {
              <button rt-button type="button" variant="step" (click)="yearChange.emit(moment.year)">
                {{ text(moment.year) }} · {{ moment.title }}
              </button>
            }
          </rt-stack>
        </rt-stack>
      }
    </rt-stack>
  `,
})
export class YearJumps {
  private readonly texts = inject(PhraseTexts)

  /** The first year of the timeline. */
  readonly since = input.required<EstimatedYear>()
  /** The last one: this year. */
  readonly until = input.required<number>()
  readonly history = input.required<readonly HistoryEvent[]>()
  readonly yearChange = output<number>()

  protected readonly hasBothEras = computed(() => this.since().year < 0)
  protected readonly moments = computed(() =>
    momentsToVisit(this.history(), { from: this.since().year, to: this.until() })
  )

  protected readonly typed = signal('')
  private readonly isWrong = signal(false)
  protected readonly error = computed(() =>
    this.isWrong()
      ? this.texts.key('timeline.wrongYear', {
          from: this.text(this.since().year),
          to: this.text(this.until()),
        })
      : undefined
  )

  protected type(text: string): void {
    this.typed.set(text)
    this.isWrong.set(false)
  }

  protected write(event: Event): void {
    event.preventDefault()
    const year = typedYear(this.typed())
    const isThere = year !== null && year >= this.since().year && year <= this.until()
    this.isWrong.set(!isThere)
    if (!isThere) return
    this.typed.set('')
    this.yearChange.emit(year)
  }

  protected text(year: number): string {
    return yearText({ year, isEstimate: false }, this.texts.language())
  }
}
