import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import { RtIconComponent } from '../icon/icon.component'

let created = 0

/** The double rule where records end and legend begins. It always says why. */
@Component({
  selector: 'rt-legend-marker',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'class': 'rule-double flex gap-3 py-3',
    'role': 'note',
    '[attr.aria-labelledby]': 'headingId',
    '[attr.aria-describedby]': 'textId',
  },
  template: `
    <rt-icon name="feather" />
    <div class="min-w-0 wrap-anywhere">
      <p class="type-name" [id]="headingId">{{ heading() }}</p>
      <p class="type-label text-ink-2" [id]="textId">{{ text() }}</p>
    </div>
  `,
})
export class RtLegendMarkerComponent {
  readonly heading = input.required<string>()
  /** Why the line is legendary from here on. */
  readonly text = input.required<string>()

  protected readonly headingId = `rt-legend-marker-${++created}`
  protected readonly textId = `${this.headingId}-text`
}
