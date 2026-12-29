import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { CountryOrigins } from '@monkiroots/shared'
import { bornIn } from '../../domain/origins/origin_counts'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtRankedBarComponent } from '../../shared/ui/ranked-bar/ranked-bar.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { CountryTexts } from './country_texts'

/** Enough to see that a few countries have almost everybody. */
const FIRST_COUNTRIES = 10

/** The countries of the map as buttons, most ancestors first: how many, when, and what is in doubt. */
@Component({
  selector: 'app-country-ranking',
  imports: [
    RtCardComponent,
    RtButtonComponent,
    RtListComponent,
    RtRankedBarComponent,
    RtStackComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      <rt-card inPanel padding="rows" [label]="'map.ranking' | transloco">
        <ul
          rt-list
          [attr.data-testid]="isTable() ? 'map.table' : null"
          [attr.aria-label]="'map.ranking' | transloco"
        >
          @for (row of rows(); track row.code) {
            <li>
              <button
                rt-ranked-bar
                type="button"
                data-testid="map.country"
                [attr.data-country]="row.code"
                [name]="row.name"
                [value]="row.count"
                [share]="row.share"
                [note]="row.note"
                [selected]="row.code === selected()"
                (click)="choose.emit(row.code)"
              ></button>
            </li>
          }
        </ul>
      </rt-card>
      @if (!isTable() && countries().length > first) {
        <rt-stack direction="row">
          <button
            rt-button
            type="button"
            data-testid="map.allCountries"
            (click)="wholeChange.emit(!whole())"
          >
            @if (whole()) {
              {{ 'map.fewer' | transloco }}
            } @else {
              {{ 'map.more' | transloco }}
            }
          </button>
        </rt-stack>
      }
    </rt-stack>
  `,
})
export class CountryRanking {
  protected readonly texts = inject(CountryTexts)

  readonly countries = input.required<readonly CountryOrigins[]>()
  readonly selected = input.required<string | null>()
  /** Every country, not only the first ones. */
  readonly whole = input.required<boolean>()
  /** The page is the countries: all of them. */
  readonly isTable = input(false)
  readonly choose = output<string>()
  readonly wholeChange = output<boolean>()

  protected readonly first = FIRST_COUNTRIES
  protected readonly rows = computed(() => {
    const countries = this.countries()
    const largest = Math.max(1, ...countries.map(bornIn))
    return (this.whole() || this.isTable() ? countries : countries.slice(0, FIRST_COUNTRIES)).map(
      (country) => ({
        code: country.countryCode,
        name: this.texts.name(country.countryCode),
        count: this.texts.births(country),
        share: bornIn(country) / largest,
        note: [this.texts.years(country), this.texts.doubt(country)]
          .filter((text) => text !== undefined)
          .join(' · '),
      })
    )
  })
}
