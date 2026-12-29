import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { TreeTour } from './tree_tour'

/**
 * The tour, offered once on the first page to whoever said who they are. It covers nothing
 * and waits: it stays until it is answered, and goes for good with either answer.
 */
@Component({
  selector: 'app-tour-offer',
  imports: [RtButtonComponent, RtCardComponent, RtStackComponent, RtTextDirective, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.hidden]': "tour.isOffered() ? null : ''" },
  template: `
    @if (tour.isOffered()) {
      <rt-card data-testid="tour.offer">
        <rt-stack gap="sm">
          <h2 rtText="name">{{ 'tour.offer.title' | transloco }}</h2>
          <p rtText="body">{{ 'tour.offer.text' | transloco }}</p>
          <rt-stack direction="row" gap="sm">
            <button
              rt-button
              type="button"
              variant="primary"
              data-testid="tour.offer.see"
              (click)="tour.start()"
            >
              {{ 'tour.offer.see' | transloco }}
            </button>
            <button
              rt-button
              type="button"
              variant="text"
              data-testid="tour.offer.no"
              (click)="tour.decline()"
            >
              {{ 'tour.offer.no' | transloco }}
            </button>
          </rt-stack>
        </rt-stack>
      </rt-card>
    }
  `,
})
export class TourOffer {
  protected readonly tour = inject(TreeTour)
}
