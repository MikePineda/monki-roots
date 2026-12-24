import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { JourneyFilter } from '../../core/tree/tree_view_models'
import { countryTone } from '../../domain/journey/journey_colours'
import { JOURNEY_PAGE } from '../../domain/journey/journey_page_size'
import type { JourneyRow } from '../../domain/journey/journey_row'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtDisclosureComponent } from '../../shared/ui/disclosure/disclosure.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtSectionComponent } from '../../shared/ui/section/section.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { JourneyPeoplePart } from './journey_people_part'
import { JourneyTexts } from './journey_texts'

/** The countries of a step with their numbers. One opens its persons, and can be followed. */
@Component({
  selector: 'app-journey-countries',
  imports: [
    JourneyPeoplePart,
    RtButtonComponent,
    RtDisclosureComponent,
    RtListComponent,
    RtSectionComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-section [heading]="'journey.countries' | transloco">
      @if (countries().length > 0) {
        <ul rt-list [attr.aria-label]="'journey.countries' | transloco">
          @for (country of countries(); track country.code) {
            <li>
              <button
                rt-disclosure
                type="button"
                data-testid="journey.country"
                [heading]="country.name"
                [detail]="country.detail"
                [country]="country.tone"
                [expanded]="open() === country.code"
                (click)="openChange.emit(open() === country.code ? null : country.code)"
              ></button>
              @if (open() === country.code) {
                <rt-stack gap="sm">
                  @if (filter().follow === null) {
                    <rt-stack direction="row">
                      <button
                        rt-button
                        type="button"
                        data-testid="journey.follow"
                        (click)="follow.emit(country.code)"
                      >
                        {{ texts.counted('journey.follow', country.count) }}
                      </button>
                    </rt-stack>
                    <p rtText="label">{{ 'journey.followHelp' | transloco }}</p>
                  }
                  <rt-stack gap="none">
                    @for (part of parts(); track part.page) {
                      <app-journey-people-part
                        [filter]="filter()"
                        [generation]="row().generation"
                        [countryCode]="country.code"
                        [page]="part.page"
                        [label]="part.label"
                        [takesFocus]="part.page > 0 && part.page === pages() - 1"
                      />
                    }
                  </rt-stack>
                  @if (parts().length < pagesInAll()) {
                    <rt-stack direction="row">
                      <button
                        rt-button
                        type="button"
                        data-testid="journey.more"
                        (click)="pages.set(parts().length + 1)"
                      >
                        {{ 'lineEnds.more' | transloco }}
                      </button>
                    </rt-stack>
                  }
                </rt-stack>
              }
            </li>
          }
        </ul>
      }
      @if (unknown(); as unknown) {
        <p rtText="label" data-testid="journey.unknown">{{ unknown }}</p>
      }
    </rt-section>
  `,
})
export class JourneyCountries {
  protected readonly texts = inject(JourneyTexts)

  readonly row = input.required<JourneyRow>()
  readonly countryCodes = input.required<readonly string[]>()
  readonly filter = input.required<JourneyFilter>()
  /** The open country; the address can ask for one that is not here. */
  readonly open = input.required<string | null>()
  readonly openChange = output<string | null>()
  /** From this step on, only those of a country. */
  readonly follow = output<string>()

  protected readonly countries = computed(() =>
    this.row().countries.map(({ countryCode, count }) => ({
      ...{ code: countryCode, count },
      name: this.texts.country(countryCode),
      detail: this.texts.counted('map.births', count),
      tone: countryTone(this.countryCodes(), countryCode),
    }))
  )
  protected readonly unknown = computed(() => {
    const { known, located } = this.row()
    return known === located ? null : this.texts.counted('journey.unknown', known - located)
  })

  /** Another step, country or filter starts from its first page. */
  protected readonly pages = linkedSignal<unknown, number>({
    source: () => ({ row: this.row(), open: this.open() }),
    computation: () => 1,
  })
  private readonly total = computed(
    () => this.countries().find(({ code }) => code === this.open())?.count ?? 0
  )
  protected readonly pagesInAll = computed(() => Math.ceil(this.total() / JOURNEY_PAGE))
  protected readonly parts = computed(() =>
    Array.from({ length: Math.min(this.pages(), this.pagesInAll()) }, (_, page) => ({
      page,
      label: this.texts.key('lineEnds.part', {
        from: this.texts.number(page * JOURNEY_PAGE + 1),
        to: this.texts.number(Math.min((page + 1) * JOURNEY_PAGE, this.total())),
      }),
    }))
  )
}
