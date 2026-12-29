import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core'
import { RtButtonComponent } from '../button/button.component'
import {
  COVER_BODY,
  COVER_HEAD,
  COVER_LEAD,
  COVER_TITLE,
  COVER_TITLES,
  DIALOG_FROM_DESKTOP,
  SHEET,
} from '../cover/cover-look'
import { RtModalCoverDirective } from '../cover/modal-cover.directive'
import { RtIconComponent } from '../icon/icon.component'

let created = 0

/**
 * What covers the page for a moment on any screen: an `rt-sheet` at the foot of a phone,
 * and from a desktop on (1024px) the same content in the middle, 520px wide and round all
 * over, over the same veil. The page behind cannot be reached and the focus goes back to
 * where it was (`rtModalCover`).
 *
 * A desktop names the key that closes it: `closeKeyLabel` ("Cerrar (Esc)") stands in place
 * of `closeLabel` there.
 */
@Component({
  selector: 'rt-dialog',
  imports: [RtButtonComponent, RtIconComponent, RtModalCoverDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      rtModalCover
      [shown]="open()"
      [held]="busy()"
      [class]="look.dialog"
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
              <button
                rt-button
                type="button"
                variant="text"
                [loading]="busy()"
                (click)="open.set(false)"
              >
                <rt-icon name="x" />
                @if (closeKeyLabel(); as withKey) {
                  <span class="desktop:hidden">{{ closeLabel() }}</span>
                  <span class="max-desktop:hidden">{{ withKey }}</span>
                } @else {
                  {{ closeLabel() }}
                }
              </button>
            }
          </div>
          <ng-content />
        </div>
      }
    </dialog>
  `,
})
export class RtDialogComponent {
  readonly heading = input.required<string>()
  /** One line under the title. */
  readonly lead = input<string>()
  readonly closeLabel = input.required<string>()
  /** The same with its key in words, for a desktop. */
  readonly closeKeyLabel = input<string>()
  /**
   * Inside a flow: "Atrás" stands in place of the way out, and `back` says that it was
   * pressed. Escape and the veil still close the dialog.
   */
  readonly backLabel = input<string>()
  readonly back = output<void>()
  /** Something that cannot be taken back is on its way: nothing closes it until that is over. */
  readonly busy = input(false)
  readonly open = model(false)

  protected readonly headingId = `rt-dialog-${++created}`
  protected readonly look = {
    ...{ dialog: `${SHEET} ${DIALOG_FROM_DESKTOP}`, body: COVER_BODY, head: COVER_HEAD },
    ...{ titles: COVER_TITLES, title: COVER_TITLE, lead: COVER_LEAD },
  }
}
