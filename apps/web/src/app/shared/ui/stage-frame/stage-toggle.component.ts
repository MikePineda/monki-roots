import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
} from '@angular/core'
import { RtIconComponent } from '../icon/icon.component'
import { STAGE_CONTROL, WHOLE_STAGE_EXIT } from './stage-control'
import { RtStageFrameComponent } from './stage-frame.component'

/**
 * The button that gives a drawing the whole screen, where the drawing puts it, and the one
 * that leaves, always in the corner at the top right. The focus goes from one to the other.
 * Without an `rt-stage-frame` around the drawing there is neither.
 */
@Component({
  selector: 'rt-stage-toggle',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `
    @if (frame?.isWhole()) {
      <button type="button" data-testid="stage.leave" [class]="exit" (click)="frame!.leave()">
        <rt-icon name="minimize" [label]="frame!.leaveLabel()" />
      </button>
    } @else if (frame) {
      <button type="button" data-testid="stage.enter" [class]="look()" (click)="frame.enter()">
        @if (words(); as words) {
          <rt-icon name="maximize" />
          {{ words }}
        } @else {
          <rt-icon name="maximize" [label]="frame.enterLabel()" />
        }
      </button>
    }
  `,
})
export class RtStageToggleComponent {
  /** In the corner of the drawing, or as one more of a row of controls with this look. */
  readonly inRow = input<string | null>(null)

  /** Beside the icon, on a pill. Without it the button has the name that the frame gives. */
  readonly words = input<string>()

  protected readonly frame = inject(RtStageFrameComponent, { optional: true })
  protected readonly exit = `${STAGE_CONTROL} ${WHOLE_STAGE_EXIT}`
  protected readonly look = computed(
    () => this.inRow() ?? `${STAGE_CONTROL} absolute top-1 right-1 z-10`
  )

  constructor() {
    const [host, injector] = [inject<ElementRef<HTMLElement>>(ElementRef), inject(Injector)]
    let before = false
    effect(() => {
      const isWhole = this.frame?.isWhole() ?? false
      if (isWhole === before) return
      before = isWhole
      afterNextRender(
        () => host.nativeElement.querySelector('button')?.focus({ preventScroll: true }),
        { injector }
      )
    })
  }
}
