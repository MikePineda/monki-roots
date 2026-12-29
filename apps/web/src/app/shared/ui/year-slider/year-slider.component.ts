import { ChangeDetectionStrategy, Component, booleanAttribute, input, output } from '@angular/core'
import { RtButtonComponent } from '../button/button.component'

/** One of the buttons that move an `rt-year-slider` by a fixed number of years. */
export interface YearStep {
  years: number
  /** What the button shows, such as "+25". */
  label: string
  /** Its accessible name, such as "25 years later". */
  name: string
}

/**
 * Picks a year, or a longer stretch of time: what is chosen in big type, a native slider over the whole range and
 * buttons for exact steps. It moves over positions on an unbroken scale and
 * gets every text ready to show, because years have no 0 and the kit does not
 * know. The slider says the year in words to a screen reader. A
 * `<button rt-button rtSliderAction>` joins the row of steps.
 */
@Component({
  selector: 'rt-year-slider',
  imports: [RtButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]':
      "'flex flex-col gap-2' + (low() ? ' wide:grid wide:grid-cols-[minmax(0,1fr)_auto] wide:items-center wide:*:col-span-2' : '')",
  },
  template: `
    <p
      aria-hidden="true"
      [class]="
        (size() === 'hero' ? 'type-number-hero whitespace-nowrap lining-nums' : 'type-title') +
        (low() ? ' wide:col-span-1! wide:col-start-1 wide:row-start-1' : '')
      "
    >
      {{ text() }}
    </p>
    <input
      #slider
      type="range"
      step="1"
      class="range-slider"
      [attr.aria-label]="label()"
      [attr.aria-valuetext]="text()"
      [min]="min()"
      [max]="max()"
      [value]="position()"
      (input)="move(slider.valueAsNumber)"
    />
    <div class="type-caption flex justify-between gap-3 text-ink-3" aria-hidden="true">
      <span>{{ minText() }}</span>
      <span class="text-right">{{ maxText() }}</span>
    </div>
    <div
      [class]="
        'grid auto-cols-fr grid-flow-col gap-2' +
        (low() ? ' wide:col-span-1! wide:col-start-2 wide:row-start-1' : '')
      "
      role="group"
      [attr.aria-label]="stepsLabel()"
    >
      @for (step of steps(); track step.years) {
        <button
          rt-button
          type="button"
          variant="step"
          [attr.aria-label]="step.name"
          [disabled]="step.years < 0 ? position() <= min() : position() >= max()"
          (click)="move(position() + step.years)"
        >
          {{ step.label }}
        </button>
      }
      <ng-content select="[rtSliderAction]" />
    </div>
  `,
})
export class RtYearSliderComponent {
  readonly label = input.required<string>()
  readonly min = input.required<number>()
  readonly max = input.required<number>()
  readonly position = input.required<number>()
  /** The chosen year, as it is written and said. */
  readonly text = input.required<string>()
  /** `title` for words, which are longer than a year. */
  readonly size = input<'hero' | 'title'>('hero')
  /** Under a drawing that needs the height: in a wide window the buttons stand beside the title. */
  readonly low = input(false, { transform: booleanAttribute })
  readonly minText = input.required<string>()
  readonly maxText = input.required<string>()
  /** Name of the group of buttons. */
  readonly stepsLabel = input.required<string>()
  readonly steps = input.required<readonly YearStep[]>()
  /** At every step of a drag: whoever listens decides how often to work. */
  readonly positionChange = output<number>()

  protected move(position: number): void {
    const next = Math.min(this.max(), Math.max(this.min(), position))
    if (next !== this.position()) this.positionChange.emit(next)
  }
}
