import { ChangeDetectionStrategy, Component, input, output } from '@angular/core'
import type { BranchRef } from '../branch/branch'
import { RtButtonComponent } from '../button/button.component'
import type { Face } from '../face/face'
import { RtFaceComponent } from '../face/face.component'
import { RtIconComponent } from '../icon/icon.component'
import { RtRelationPillComponent } from '../relation-pill/relation-pill.component'
import { PEEK_PAPER, peekPlace } from './peek-place'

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
    <div [class]="paper">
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

  protected readonly paper = PEEK_PAPER
  protected readonly place = peekPlace()
}
