import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
  output,
} from '@angular/core'
import type { BranchRef } from '../branch/branch'
import { RtButtonComponent } from '../button/button.component'
import type { Face } from '../face/face'
import { RtFaceComponent } from '../face/face.component'
import { RtIconComponent } from '../icon/icon.component'
import { RtRelationPillComponent } from '../relation-pill/relation-pill.component'
import { RtStageFrameComponent } from '../stage-frame/stage-frame.component'

/** Over the bottom navigation, as tall as the frame of the app says that is now. */
const OVER_THE_NAVIGATION =
  'sticky bottom-[var(--frame-foot,calc(var(--nav)+env(safe-area-inset-bottom)))] z-10 -mx-4 block ' +
  'desktop:hidden'
/** Over a drawing that has the whole screen, on every size of it. */
const OVER_THE_STAGE =
  'visible fixed inset-x-0 bottom-0 z-20 mx-auto block max-w-(--column-max) bg-surface-0 rounded-t-lg ' +
  'pb-[env(safe-area-inset-bottom)]'

/**
 * Whoever was chosen in a drawing, without leaving it: a sheet at the foot of a phone, above
 * the navigation, with an edge of ink and no veil, so the drawing stays in sight and in
 * reach above it. On a desktop `rt-person-panel` says it beside the drawing, and this is
 * there only while the drawing has the whole screen.
 *
 * The content is the one filled way on, a link or a button: "Ver su página". It keeps to the
 * foot with `position: sticky`, which stops at the edges of its parent: it goes right after
 * the drawing, inside its `rt-stage-frame`, which then tells the drawing what is covered.
 */
@Component({
  selector: 'rt-person-peek',
  imports: [RtButtonComponent, RtFaceComponent, RtIconComponent, RtRelationPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'place()', 'role': 'group', '[attr.aria-label]': 'label()' },
  template: `
    <div
      class="flex max-h-[60dvh] flex-col gap-3 overflow-y-auto rounded-t-lg border-t-2 border-ink-1 bg-surface-0 px-4 pt-4 pb-3 text-ink-1"
    >
      <div class="flex items-center gap-4">
        <rt-face size="large" [face]="face()" />
        <div class="min-w-0 flex-1 wrap-anywhere" aria-live="polite">
          <div
            [class]="legendary() ? 'type-name-legendary text-ink-2' : 'type-title'"
            role="heading"
            aria-level="2"
          >
            {{ name() }}
          </div>
          @if (detail()) {
            <p class="type-year text-ink-2">{{ detail() }}</p>
          }
        </div>
      </div>
      @if (relation(); as relation) {
        <rt-relation-pill [text]="relation" [branch]="branch()" />
      }
      <div class="flex flex-wrap gap-2 *:flex-auto">
        <ng-content />
        <button
          rt-button
          type="button"
          variant="step"
          data-testid="peek.close"
          (click)="dismiss.emit()"
        >
          <rt-icon name="x" />
          {{ closeLabel() }}
        </button>
      </div>
    </div>
  `,
})
export class RtPersonPeekComponent {
  /** What this is: "La persona elegida". */
  readonly label = input.required<string>()
  readonly name = input.required<string>()
  readonly face = input.required<Face>()
  /** Years and country, in one line. */
  readonly detail = input<string>()
  /** What they are to the reader, as a sentence. */
  readonly relation = input<string>()
  readonly branch = input<BranchRef>()
  /** Past the legendary line: the name in italics. */
  readonly legendary = input(false)
  readonly closeLabel = input.required<string>()
  readonly dismiss = output<void>()

  private readonly frame = inject(RtStageFrameComponent, { optional: true })
  protected readonly place = computed(() =>
    this.frame?.isWhole() ? OVER_THE_STAGE : OVER_THE_NAVIGATION
  )

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    this.frame?.standing.set(host)
    inject(DestroyRef).onDestroy(() =>
      this.frame?.standing.update((one) => (one === host ? null : one))
    )
  }
}
