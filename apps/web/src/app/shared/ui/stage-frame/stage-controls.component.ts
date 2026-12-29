import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { isDesktopWide } from '../breakpoint/desktop-width'
import type { IconName } from '../icon/icon-names'
import { RtIconComponent } from '../icon/icon.component'
import { STAGE_CONTROL, STAGE_PILL, WHOLE_STAGE_CONTROLS } from './stage-control'
import { RtStageFrameComponent } from './stage-frame.component'
import { RtStageToggleComponent } from './stage-toggle.component'

/** One thing that a drawing does when it is asked: nearer, farther, all of it. */
export interface StageAction {
  id: string
  icon: IconName
  /** What it does, in the one or two words of a pill. */
  label: string
  testId: string
  isOff?: boolean
  /** Only over the whole screen. In the page it is behind "Más opciones". */
  isExtra?: boolean
}

/**
 * The controls that stand on a drawing: pills with words at its top left on a desktop, with
 * the one for the whole screen last, and a row of round buttons there while it has the whole
 * screen. In the page of a phone nothing floats over a drawing and this shows nothing: what
 * it needs is in a row under it, and the rest behind "Más opciones".
 *
 * On a phone the drawing puts its own `rt-stage-toggle` in that row, and keeps it there for
 * the way out: the focus goes from one button to the other.
 */
@Component({
  selector: 'rt-stage-controls',
  imports: [RtIconComponent, RtStageToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'place()' },
  template: `
    @if (isWhole()) {
      @for (action of actions(); track action.id) {
        <button
          type="button"
          [attr.data-testid]="action.testId"
          [class]="round"
          [disabled]="action.isOff ?? false"
          (click)="act.emit(action.id)"
        >
          <rt-icon [name]="action.icon" [label]="action.label" />
        </button>
      }
    } @else if (isDesktop()) {
      @for (action of near(); track action.id) {
        <button
          type="button"
          [attr.data-testid]="action.testId"
          [class]="pill"
          [disabled]="action.isOff ?? false"
          (click)="act.emit(action.id)"
        >
          <rt-icon [name]="action.icon" />
          {{ action.label }}
        </button>
      }
    }
    @if (isDesktop()) {
      <rt-stage-toggle [inRow]="pill" [words]="wholeLabel()" />
    }
  `,
})
export class RtStageControlsComponent {
  readonly actions = input.required<readonly StageAction[]>()
  /** What the pill for the whole screen says. */
  readonly wholeLabel = input.required<string>()
  readonly act = output<string>()

  private readonly frame = inject(RtStageFrameComponent, { optional: true })
  protected readonly isDesktop = isDesktopWide()
  protected readonly isWhole = computed(() => this.frame?.isWhole() ?? false)
  protected readonly near = computed(() => this.actions().filter(({ isExtra }) => !isExtra))
  protected readonly round = STAGE_CONTROL
  protected readonly pill = STAGE_PILL
  protected readonly place = computed(() =>
    this.isWhole()
      ? WHOLE_STAGE_CONTROLS
      : this.isDesktop()
        ? 'absolute top-3 right-3 left-3 z-10 flex flex-wrap gap-2 pointer-events-none *:pointer-events-auto'
        : 'hidden'
  )
}
