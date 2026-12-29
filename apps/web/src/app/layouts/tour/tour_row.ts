import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  inject,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { TreeTour } from './tree_tour'

/** The row that starts the tour again. Whoever skips it finds the focus on the row. */
@Component({
  selector: 'app-tour-row',
  imports: [RtListRowComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      rt-list-row
      type="button"
      icon="compass"
      aria-haspopup="dialog"
      data-testid="tour.row"
      [heading]="'tour.action' | transloco"
      [detail]="'tour.actionDetail' | transloco"
      (click)="tour.start()"
    ></button>
  `,
})
export class TourRow {
  protected readonly tour = inject(TreeTour)

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    if (this.tour.takesFocusBack()) {
      afterNextRender(() => host.querySelector('button')?.focus({ preventScroll: true }))
    }
  }
}
