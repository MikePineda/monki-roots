import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import { RtIconComponent } from '../icon/icon.component'

let created = 0

/** The dashed rule where records end and legend begins, and a note that always says why. */
@Component({
  selector: 'rt-legend-marker',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'class': 'flex gap-3 border-t border-dashed border-hairline-strong py-3 text-ink-1',
    'role': 'note',
    '[attr.aria-labelledby]': 'headingId',
    '[attr.aria-describedby]': 'textId',
  },
  template: `
    <rt-icon name="feather" />
    <div class="min-w-0 wrap-anywhere">
      <p class="type-body-strong" [id]="headingId">{{ heading() }}</p>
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
