import { ChangeDetectionStrategy, Component, input, output } from '@angular/core'
import { RtButtonComponent } from '../button/button.component'
import { RtIconComponent } from '../icon/icon.component'

/** A small whole number between a button for one less and one for one more. */
@Component({
  selector: 'rt-stepper',
  imports: [RtButtonComponent, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'class': 'flex items-center justify-between gap-3 border-b border-hairline py-1',
    'role': 'group',
    '[attr.aria-label]': 'label()',
  },
  template: `
    <button
      rt-button
      type="button"
      variant="icon"
      [disabled]="value() <= least()"
      (click)="valueChange.emit(value() - 1)"
    >
      <rt-icon name="minus" [label]="lessLabel()" />
    </button>
    <span
      class="type-body-strong min-w-0 text-center tabular-nums wrap-anywhere"
      aria-live="polite"
    >
      {{ text() }}
    </span>
    <button
      rt-button
      type="button"
      variant="icon"
      [disabled]="value() >= most()"
      (click)="valueChange.emit(value() + 1)"
    >
      <rt-icon name="plus" [label]="moreLabel()" />
    </button>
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
