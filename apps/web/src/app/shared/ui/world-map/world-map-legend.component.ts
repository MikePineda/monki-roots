import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import { MAP_FILLS, MOVE_WIDTHS, type MapTone, type MapWeight } from './map-tones'

export interface MapLegendEntry {
  id: string
  /** The sample is a country of this tone, or a line of this weight. */
  tone?: MapTone
  weight?: MapWeight
  label: string
}

let created = 0

/** What the shades and the lines of an `rt-world-map` mean, in words. */
@Component({
  selector: 'rt-world-map-legend',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul
      role="list"
      class="type-label flex flex-wrap gap-x-4 gap-y-1 text-ink-1"
      [attr.aria-label]="label()"
    >
      @for (entry of entries(); track entry.id) {
        <li class="flex min-h-6 items-center gap-2" data-testid="map.legend">
          <svg class="h-4 w-6 shrink-0" viewBox="0 0 24 16" aria-hidden="true" focusable="false">
            @if (entry.weight; as weight) {
              <path
                class="fill-none stroke-accent"
                d="M1 8h22"
                [attr.stroke-width]="widths[weight]"
              />
            } @else if (entry.tone; as tone) {
              <rect
                x="1"
                y="1"
                width="22"
                height="14"
                [attr.class]="'stroke-hairline-strong ' + fills[tone]"
              />
              @if (tone === 'guess') {
                <pattern
                  [id]="hatch"
                  width="5"
                  height="5"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <path class="stroke-ink-2" d="M1 0v5" stroke-width="1.5" />
                </pattern>
                <rect x="1" y="1" width="22" height="14" [attr.fill]="'url(#' + hatch + ')'" />
              }
            }
          </svg>
          {{ entry.label }}
        </li>
      }
    </ul>
  `,
})
export class RtWorldMapLegendComponent {
  readonly label = input.required<string>()
  readonly entries = input.required<readonly MapLegendEntry[]>()

  protected readonly fills = MAP_FILLS
  protected readonly widths = MOVE_WIDTHS
  protected readonly hatch = `rt-map-legend-hatch-${++created}`
}
