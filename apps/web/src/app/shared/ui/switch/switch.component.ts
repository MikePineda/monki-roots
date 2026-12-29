import { ChangeDetectionStrategy, Component, input, model } from '@angular/core'
import { RtIconComponent } from '../icon/icon.component'

const TRACK = 'flex h-8 w-14 flex-none items-center rounded-full border px-0.5 transition-colors '
const THUMB = 'flex size-6 items-center justify-center rounded-full transition-colors '

/**
 * One thing that is on or off, and acts at once. On has three cues: the side of
 * the thumb, its tick and the fill.
 */
@Component({
  selector: 'rt-switch',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <button
      type="button"
      role="switch"
      class="type-label ring-inside flex min-h-(--row-setting) w-full cursor-pointer items-center justify-between gap-4 py-2 text-left text-ink-1 transition-colors hover:bg-surface-2"
      [attr.aria-checked]="checked()"
      [attr.data-testid]="testId()"
      (click)="checked.set(!checked())"
    >
      <span class="min-w-0 wrap-anywhere">{{ label() }}</span>
      <span aria-hidden="true" [class]="checked() ? trackOn : trackOff">
        <span data-thumb [class]="checked() ? thumbOn : thumbOff">
          @if (checked()) {
            <rt-icon name="check" />
          }
        </span>
      </span>
    </button>
  `,
})
export class RtSwitchComponent {
  readonly label = input.required<string>()
  readonly checked = model.required<boolean>()
  readonly testId = input<string>()

  protected readonly trackOn = `${TRACK} justify-end border-accent-fill bg-accent-fill`
  protected readonly trackOff = `${TRACK} justify-start border-hairline-strong bg-surface-0`
  protected readonly thumbOn = `${THUMB} bg-on-accent text-accent-fill`
  protected readonly thumbOff = `${THUMB} bg-hairline-strong`
}
