import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import { COUNTRY_FILLS, type CountryTone } from './country-tones'

let created = 0

/** A sample of the colour of a country, next to its name: it has no other meaning. */
@Component({
  selector: 'rt-country-mark',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0' },
  template: `
    <svg class="size-3.5" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
      @if (tone(); as tone) {
        @if (tone === 'unknown') {
          <pattern
            [id]="hatch"
            width="4"
            height="4"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <path class="stroke-hairline-strong" d="M1 0v4" stroke-width="1.4" />
          </pattern>
          <rect
            class="stroke-hairline-strong"
            x=".5"
            y=".5"
            width="13"
            height="13"
            [attr.fill]="'url(#' + hatch + ')'"
          />
        } @else {
          <rect width="14" height="14" rx="1" [attr.class]="fills[tone]" />
        }
      }
    </svg>
  `,
})
export class RtCountryMarkComponent {
  readonly tone = input.required<CountryTone>()

  protected readonly fills = COUNTRY_FILLS
  protected readonly hatch = `rt-country-hatch-${++created}`
}
