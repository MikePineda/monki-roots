import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import { RtTextDirective } from '../text/text.directive'

/**
 * What is outside the view of an `rt-world-map`, with the button that shows it. It has
 * room for two lines at all times: a slider below stays under the finger that moves it.
 */
@Component({
  selector: 'rt-world-map-caption',
  imports: [RtTextDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col items-start' },
  template: `
    <p rtText="label" class="min-h-[2lh]">{{ text() }}</p>
    <ng-content />
  `,
})
export class RtWorldMapCaptionComponent {
  readonly text = input.required<string>()
}
