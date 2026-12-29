import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { countryTone } from '../../domain/journey/journey_colours'
import type { JourneyRow } from '../../domain/journey/journey_row'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtRankedBarComponent } from '../../shared/ui/ranked-bar/ranked-bar.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { JourneyTexts } from './journey_texts'

/** The countries of a step with their numbers, in the colours of the map. One opens its persons. */
@Component({
  selector: 'app-journey-countries',
  imports: [
    RtCardComponent,
    RtListComponent,
    RtRankedBarComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      @if (countries().length > 0) {
        <rt-card inPanel padding="rows" [label]="'journey.countries' | transloco">
          <ul rt-list [attr.aria-label]="'journey.countries' | transloco">
            @for (country of countries(); track country.code) {
              <li>
                <button
                  rt-ranked-bar
                  type="button"
                  data-testid="journey.country"
                  [country]="country.tone"
                  [name]="country.name"
                  [value]="country.births"
                  [share]="country.share"
                  [selected]="open() === country.code"
                  (click)="openChange.emit(open() === country.code ? null : country.code)"
                ></button>
              </li>
            }
          </ul>
        </rt-card>
      }
      @if (unknown(); as unknown) {
        <p rtText="label" data-testid="journey.unknown">{{ unknown }}</p>
      }
    </rt-stack>
  `,
})
export class JourneyCountries {
  private readonly texts = inject(JourneyTexts)

  readonly row = input.required<JourneyRow>()
  readonly countryCodes = input.required<readonly string[]>()
  /** The open country; the address can ask for one that is not here. */
  readonly open = input.required<string | null>()
  readonly openChange = output<string | null>()

  protected readonly countries = computed(() => {
    const { countries } = this.row()
    const largest = Math.max(1, ...countries.map(({ count }) => count))
    return countries.map(({ countryCode, count }) => ({
      ...{ code: countryCode, share: count / largest },
      name: this.texts.country(countryCode),
      births: this.texts.counted('map.births', count),
      tone: countryTone(this.countryCodes(), countryCode),
    }))
  })
  protected readonly unknown = computed(() => {
    const { known, located } = this.row()
    return known === located ? null : this.texts.counted('journey.unknown', known - located)
  })
}
