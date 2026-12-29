import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
  output,
} from '@angular/core'
import { RtButtonComponent } from '../button/button.component'
import { RtRoundButtonComponent } from '../round-button/round-button.component'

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
 * know. The slider says the year in words to a screen reader.
 *
 * A year (`hero`) stands between two round buttons, the first step at its left and the last
 * at its right, in a slot that does not change: the buttons stay where they are while the
 * year moves. Longer words (`title`) stand over the slider, with the steps in a row under
 * it, which a `<button rt-button rtSliderAction>` joins.
 */
@Component({
  selector: 'rt-year-slider',
  imports: [RtButtonComponent, RtRoundButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]':
      "'flex flex-col gap-2' + (low() ? ' wide:grid wide:grid-cols-[minmax(0,1fr)_auto] wide:items-center wide:*:col-span-2' : '')",
  },
  template: `
    @if (size() === 'hero') {
      <div class="@container" role="group" [attr.aria-label]="stepsLabel()">
        <div class="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2">
          @if (steps().at(0); as step) {
            <button
              rt-round-button
              type="button"
              size="large"
              icon="minus"
              class="@max-words:row-start-2"
              [label]="step.name"
              [disabled]="position() <= min()"
              (click)="move(position() + step.years)"
            ></button>
          }
          <!-- The slider says it. -->
          <p
            aria-hidden="true"
            [class]="
              'flex min-h-14.5 items-center justify-center text-center whitespace-nowrap lining-nums ' +
              '@max-words:col-span-3 @max-words:row-start-1 ' +
              (text().length > shortYear ? 'type-display' : 'type-number-hero')
            "
          >
            {{ text() }}
          </p>
          @if (steps().at(-1); as step) {
            <button
              rt-round-button
              type="button"
              size="large"
              icon="plus"
              class="@max-words:col-start-3 @max-words:row-start-2"
              [label]="step.name"
              [disabled]="position() >= max()"
              (click)="move(position() + step.years)"
            ></button>
          }
        </div>
      </div>
    } @else {
      <p
        aria-hidden="true"
        [class]="
          'type-title' + (low() ? ' wide:col-span-1! wide:col-start-1 wide:row-start-1' : '')
        "
      >
        {{ text() }}
      </p>
    }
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
      [style.--gone.%]="gone()"
      (input)="move(slider.valueAsNumber)"
    />
    <div class="type-caption flex justify-between gap-3 text-ink-2" aria-hidden="true">
      <span>{{ minText() }}</span>
      <span class="text-right">{{ maxText() }}</span>
    </div>
    @if (size() !== 'hero') {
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
    }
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
  /** Of a `title` under a drawing that needs the height: in a wide window its buttons stand beside it. */
  readonly low = input(false, { transform: booleanAttribute })
  readonly minText = input.required<string>()
  readonly maxText = input.required<string>()
  /** Name of the group of buttons. */
  readonly stepsLabel = input.required<string>()
  readonly steps = input.required<readonly YearStep[]>()
  /** At every step of a drag: whoever listens decides how often to work. */
  readonly positionChange = output<number>()

  /** "1926" and "50 a. C." do not fit in one type between two buttons. */
  protected readonly shortYear = 'c. 1926'.length
  protected readonly gone = computed(() => {
    const length = this.max() - this.min()
    return length === 0 ? 0 : ((this.position() - this.min()) / length) * 100
  })

  protected move(position: number): void {
    const next = Math.min(this.max(), Math.max(this.min(), position))
    if (next !== this.position()) this.positionChange.emit(next)
  }
}
