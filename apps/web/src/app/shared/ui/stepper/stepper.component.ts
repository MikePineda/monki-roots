import { ChangeDetectionStrategy, Component, input, output } from '@angular/core'
import { RtRoundButtonComponent } from '../round-button/round-button.component'

/**
 * A small whole number between a round button for one less and one for one more, with the
 * number in words between them. At an end its button is off.
 */
@Component({
  selector: 'rt-stepper',
  imports: [RtRoundButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'class': 'flex items-center gap-3',
    'role': 'group',
    '[attr.aria-label]': 'label()',
  },
  template: `
    <button
      rt-round-button
      type="button"
      icon="minus"
      [label]="lessLabel()"
      [disabled]="value() <= least()"
      (click)="valueChange.emit(value() - 1)"
    ></button>
    <span
      class="type-body-strong min-w-0 text-center tabular-nums wrap-anywhere"
      aria-live="polite"
    >
      {{ text() }}
    </span>
    <button
      rt-round-button
      type="button"
      icon="plus"
      [label]="moreLabel()"
      [disabled]="value() >= most()"
      (click)="valueChange.emit(value() + 1)"
    ></button>
  `,
})
export class RtStepperComponent {
  readonly value = input.required<number>()
  readonly least = input.required<number>()
  readonly most = input.required<number>()
  /** What is counted. */
  readonly label = input.required<string>()
  /** The number in words: "4 generaciones". */
  readonly text = input.required<string>()
  readonly lessLabel = input.required<string>()
  readonly moreLabel = input.required<string>()
  readonly valueChange = output<number>()
}
