import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core'
import { RtButtonComponent } from '../button/button.component'
import {
  COVER_BODY,
  COVER_HEAD,
  COVER_LEAD,
  COVER_TITLE,
  COVER_TITLES,
  SHEET,
} from '../cover/cover-look'
import { RtModalCoverDirective } from '../cover/modal-cover.directive'
import { RtIconComponent } from '../icon/icon.component'

let created = 0

/**
 * A sheet that rises from the foot of the screen over the veil, at every width: the paper
 * of the page with an edge and a round top, a title with an optional line under it, and the
 * way out at the top right. It is as tall as its content, and scrolls inside itself when
 * that is more than the screen. The page behind cannot be reached, and the focus goes back
 * to where it was (`rtModalCover`). Only one thing covers the page at a time.
 *
 * What is a sheet on a phone and a dialog on a desktop is an `rt-dialog`.
 */
@Component({
  selector: 'rt-sheet',
  imports: [RtButtonComponent, RtIconComponent, RtModalCoverDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      rtModalCover
      [shown]="open()"
      [class]="look.sheet"
      [attr.aria-labelledby]="headingId"
      (dismissed)="open.set(false)"
    >
      @if (open()) {
        <div [class]="look.body">
          <div [class]="look.head">
            <div [class]="look.titles">
              <h2 tabindex="-1" [class]="look.title" [id]="headingId">{{ heading() }}</h2>
              @if (lead(); as lead) {
                <p [class]="look.lead">{{ lead }}</p>
              }
            </div>
            @if (backLabel(); as backLabel) {
              <button rt-button type="button" variant="text" (click)="back.emit()">
                <rt-icon name="arrow-left" />
                {{ backLabel }}
              </button>
            } @else {
              <button rt-button type="button" variant="text" (click)="open.set(false)">
                <rt-icon name="x" />
                {{ closeLabel() }}
              </button>
            }
          </div>
          <ng-content />
        </div>
      }
    </dialog>
  `,
})
export class RtSheetComponent {
  readonly heading = input.required<string>()
  /** One line under the title. */
  readonly lead = input<string>()
  readonly closeLabel = input.required<string>()
  /**
   * Inside a flow: "Atrás" stands in place of the way out, and `back` says that it was
   * pressed. Escape and the veil still close the sheet.
   */
  readonly backLabel = input<string>()
  readonly back = output<void>()
  readonly open = model(false)

  protected readonly headingId = `rt-sheet-${++created}`
  protected readonly look = {
    ...{ sheet: SHEET, body: COVER_BODY, head: COVER_HEAD },
    ...{ titles: COVER_TITLES, title: COVER_TITLE, lead: COVER_LEAD },
  }
}
