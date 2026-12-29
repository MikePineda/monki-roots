import { ChangeDetectionStrategy, Component, input, output } from '@angular/core'
import { RtButtonComponent } from '../button/button.component'
import type { Face } from '../face/face'
import { RtFaceComponent } from '../face/face.component'
import { RtIconComponent } from '../icon/icon.component'
import { PEEK_PAPER, peekPlace } from '../person-peek/peek-place'

/** Somebody who was there: their face and the one name that fits under it. */
export interface PeekFace {
  id: string
  name: string
  face: Face
}

/**
 * The country that was chosen on a map, without leaving it: the sheet of `rt-person-peek`,
 * with the name of the country, how many and when, and the first few who were born there.
 * On a desktop `rt-place-panel` says it beside the map.
 *
 * The content is the way on, a button or a link: "Ver quiénes son". It goes right after
 * the drawing, inside its `rt-stage-frame`, as an `rt-person-peek` does.
 */
@Component({
  selector: 'rt-place-peek',
  imports: [RtButtonComponent, RtFaceComponent, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'place()', 'role': 'group', '[attr.aria-label]': 'label()' },
  template: `
    <div [class]="paper">
      <div class="wrap-anywhere" aria-live="polite">
        <div class="type-title" role="heading" aria-level="2">{{ name() }}</div>
        @if (detail()) {
          <p class="type-year text-ink-2">{{ detail() }}</p>
        }
      </div>
      @if (people().length > 0) {
        <ul role="list" class="grid grid-cols-4 gap-2" [attr.aria-label]="peopleLabel()">
          @for (one of people(); track one.id) {
            <li class="flex min-w-0 flex-col items-center gap-1 text-center">
              <rt-face size="small" alt="" [face]="one.face" />
              <span class="type-caption max-w-full wrap-anywhere">{{ one.name }}</span>
            </li>
          }
        </ul>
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
export class RtPlacePeekComponent {
  /** What this is: "País elegido". */
  readonly label = input.required<string>()
  readonly name = input.required<string>()
  /** How many and when, in one line. */
  readonly detail = input<string>()
  /** Four at most: the others are behind the way on. */
  readonly people = input<readonly PeekFace[]>([])
  /** Who they are, for whoever hears the list. */
  readonly peopleLabel = input<string>()
  readonly closeLabel = input.required<string>()
  readonly dismiss = output<void>()

  protected readonly paper = PEEK_PAPER
  protected readonly place = peekPlace()
}
