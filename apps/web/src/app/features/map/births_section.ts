import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import type { BirthsPage } from '../../core/tree/tree_view_models'
import { centuryText } from '../../domain/century'
import { BIRTH_PAGE } from '../../domain/origins/birth_page_size'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtSectionComponent } from '../../shared/ui/section/section.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { BirthsPart } from './births_part'
import { BirthsRows } from './births_rows'
import { CountryTexts } from './country_texts'

/** Who was born in the selected country: the first page, those opened after it, and the way to more. */
@Component({
  selector: 'app-births-section',
  imports: [
    BirthsPart,
    BirthsRows,
    RtButtonComponent,
    RtSectionComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-section data-testid="map.births" [heading]="heading()">
      <p #count rtText="body" rtTextTone="secondary" tabindex="-1" data-testid="map.birthCount">
        {{ sentence() }}
      </p>
      @if (answer().total > 0) {
        <rt-stack gap="none">
          <app-births-rows [rows]="answer().rows" [label]="partLabel(0)" />
          @for (page of parts(); track page) {
            <app-births-part
              [countryCode]="answer().countryCode"
              [century]="answer().century"
              [page]="page"
              [label]="partLabel(page)"
              [takesFocus]="page === asked()"
            />
          }
        </rt-stack>
      }
      @if (pagesInAll() > 1) {
        <p rtText="label" aria-live="polite" data-testid="map.shown">{{ shown() }}</p>
      }
      @if (parts().length + 1 < pagesInAll()) {
        <rt-stack direction="row">
          <button rt-button type="button" data-testid="map.morePeople" (click)="more()">
            {{ 'lineEnds.more' | transloco }}
          </button>
        </rt-stack>
      }
    </rt-section>
  `,
})
export class BirthsSection {
  private readonly texts = inject(PhraseTexts)
  private readonly countries = inject(CountryTexts)
  private readonly count = viewChild.required<ElementRef<HTMLElement>>('count')

  readonly answer = input.required<BirthsPage>()
  /** How many pages are open; an address can ask for more than there are. */
  readonly pages = input.required<number>()
  readonly pagesChange = output<number>()

  private readonly key = computed(() => `${this.answer().countryCode} ${this.answer().century}`)
  /** The page the button just opened; none for another country, nor on arrival. */
  protected readonly asked = linkedSignal<string, number | null>({
    source: this.key,
    computation: () => null,
  })

  protected readonly heading = computed(() =>
    this.texts.key('map.bornIn', { country: this.countries.name(this.answer().countryCode) })
  )
  protected readonly sentence = computed(() => {
    const { total, century } = this.answer()
    if (century === null) return this.countries.counted('map.nearestFirst', total)
    const params = { century: centuryText(century, this.texts.language()) }
    return total === 0
      ? this.texts.key('map.nobodyThen', params)
      : this.countries.counted('map.nearestFirstThen', total, params)
  })
  protected readonly pagesInAll = computed(() => Math.ceil(this.answer().total / BIRTH_PAGE))
  protected readonly parts = computed(() =>
    Array.from(
      { length: Math.max(0, Math.min(this.pages(), this.pagesInAll()) - 1) },
      (_, at) => at + 1
    )
  )
  protected readonly shown = computed(() => {
    const { total } = this.answer()
    return this.texts.key('lineEnds.shown', {
      shown: this.countries.number(Math.min((this.parts().length + 1) * BIRTH_PAGE, total)),
      total: this.countries.number(total),
    })
  })

  /** Brings the reader here, from the map or from the list below. */
  focus(): void {
    this.count().nativeElement.focus()
  }

  protected partLabel(page: number): string {
    const { total, countryCode } = this.answer()
    return this.texts.key('map.part', {
      from: this.countries.number(page * BIRTH_PAGE + 1),
      to: this.countries.number(Math.min((page + 1) * BIRTH_PAGE, total)),
      country: this.countries.name(countryCode),
    })
  }

  protected more(): void {
    const next = this.parts().length + 1
    this.asked.set(next)
    this.pagesChange.emit(next + 1)
  }
}
