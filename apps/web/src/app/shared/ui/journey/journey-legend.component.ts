import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import { RtCountryMarkComponent } from './country-mark.component'
import type { CountryTone } from './country-tones'

export interface JourneyLegendEntry {
  /** The colour of a country, a place of the step before, or a line of the map. */
  mark: CountryTone | 'before' | 'route'
  label: string
}

/** What the marks of an `rt-journey-map` and the bands of an `rt-generation-river` mean. */
@Component({
  selector: 'rt-journey-legend',
  imports: [RtCountryMarkComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul
      role="list"
      class="type-label flex flex-wrap gap-x-4 gap-y-1 text-ink-1"
      [attr.aria-label]="label()"
    >
      @for (entry of entries(); track entry.mark) {
        <li class="flex min-h-6 min-w-0 items-center gap-2 wrap-anywhere">
          @if (entry.mark === 'before') {
            <svg class="size-3.5 shrink-0" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
              <circle
                class="fill-surface-0 stroke-hairline-strong"
                cx="7"
                cy="7"
                r="3.5"
                stroke-width="1.5"
              />
            </svg>
          } @else if (entry.mark === 'route') {
            <svg
              class="h-3.5 w-6 shrink-0"
              viewBox="0 0 24 14"
              aria-hidden="true"
              focusable="false"
            >
              <path class="fill-none stroke-ink-1" d="M1 7h16" stroke-width="2" />
              <path class="fill-ink-1" d="M15 2.5 23 7l-8 4.5Z" />
            </svg>
          } @else {
            <rt-country-mark [tone]="entry.mark" />
          }
          {{ entry.label }}
        </li>
      }
    </ul>
  `,
})
export class RtJourneyLegendComponent {
  readonly label = input.required<string>()
  readonly entries = input.required<readonly JourneyLegendEntry[]>()
}
