import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import { RtTextDirective } from '../text/text.directive'

/**
 * A sentence about an `rt-world-map` that changes with it: the largest countries, or what is
 * outside the view, with the button that shows it. It has room for two lines at all times: a slider below stays under the finger that moves it.
 */
@Component({
  selector: 'rt-world-map-caption',
  imports: [RtTextDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'flex flex-col items-start desktop:flex-row desktop:items-center desktop:justify-between desktop:gap-4 desktop:*:shrink-0 desktop:*:first:shrink',
  },
  template: `
    <p rtText="label" class="min-h-[2lh] wide:min-h-0">{{ text() }}</p>
    <ng-content />
  `,
})
export class RtWorldMapCaptionComponent {
  readonly text = input.required<string>()
}
