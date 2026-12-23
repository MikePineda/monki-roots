import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { FAN_COLOURS, type FanColour } from '../../domain/fan/fan_address'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtSheetComponent } from '../../shared/ui/sheet/sheet.component'

/** What the fan is coloured by, one of five. */
@Component({
  selector: 'app-fan-colour-sheet',
  imports: [RtListComponent, RtListRowComponent, RtSheetComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-sheet
      data-testid="fan.colours"
      [heading]="'fan.colourBy' | transloco"
      [closeLabel]="'more.dismiss' | transloco"
      [(open)]="open"
    >
      <ul rt-list>
        @for (colour of colours; track colour) {
          <li>
            <button
              rt-list-row
              type="button"
              [attr.data-testid]="'fan.colour.' + colour"
              [heading]="'fan.colour.' + colour | transloco"
              [detail]="'fan.colourHelp.' + colour | transloco"
              [selected]="colour === chosen()"
              (click)="pick(colour)"
            ></button>
          </li>
        }
      </ul>
    </rt-sheet>
  `,
})
export class FanColourSheet {
  readonly open = model(false)
  readonly chosen = input.required<FanColour>()
  readonly choose = output<FanColour>()

  protected readonly colours = FAN_COLOURS

  protected pick(colour: FanColour): void {
    this.open.set(false)
    this.choose.emit(colour)
  }
}
