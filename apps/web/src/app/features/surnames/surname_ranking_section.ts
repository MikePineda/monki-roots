import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  model,
  output,
  viewChild,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { SurnameRanking } from '../../core/tree/tree_view_models'
import { SURNAME_PAGE } from '../../domain/surnames/surname_page_size'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { RtTextFieldComponent } from '../../shared/ui/text-field/text-field.component'
import { SurnameRankingPart } from './surname_ranking_part'
import { SurnameTexts } from './surname_texts'

/** Every surname of the ancestors: the totals in words, a search, and the ranking some at a time. */
@Component({
  selector: 'app-surname-ranking-section',
  imports: [
    RtButtonComponent,
    RtCardComponent,
    RtStackComponent,
    RtTextDirective,
    RtTextFieldComponent,
    SurnameRankingPart,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="md">
      <p rtText="body" data-testid="surnames.totals">{{ totals() }}</p>
      <rt-text-field
        kind="search"
        data-testid="surnames.field"
        [label]="'surnames.ranking.search' | transloco"
        [clearLabel]="'surnames.ranking.clear' | transloco"
        [(value)]="typed"
      />
      <p #count rtText="label" tabindex="-1" aria-live="polite" data-testid="surnames.found">
        {{ found() }}
      </p>
      <rt-card padding="rows">
        @for (part of parts(); track part.page) {
          <app-surname-ranking-part
            [text]="ranking().text"
            [page]="part.page"
            [label]="part.label"
            [selected]="selected()"
            [people]="people()"
            [panelInside]="panelInside()"
            (peopleChange)="peopleChange.emit($event)"
            (choose)="choose.emit($event)"
          />
        }
      </rt-card>
      @if (ranking().total > pageSize) {
        <p rtText="label" aria-live="polite" data-testid="surnames.shown">{{ shown() }}</p>
      }
      @if (parts().length < pagesInAll()) {
        <rt-stack direction="row">
          <button
            rt-button
            type="button"
            data-testid="surnames.more"
            (click)="pagesChange.emit(parts().length + 1)"
          >
            {{ 'lineEnds.more' | transloco }}
          </button>
        </rt-stack>
      }
    </rt-stack>
  `,
})
export class SurnameRankingSection {
  private readonly texts = inject(SurnameTexts)
  private readonly count = viewChild.required<ElementRef<HTMLElement>>('count')

  /** Its first page, for the totals and the text that was looked for. */
  readonly ranking = input.required<SurnameRanking>()
  readonly typed = model.required<string>()
  /** How many pages are open; an address can ask for more than there are. */
  readonly pages = input.required<number>()
  readonly pagesChange = output<number>()
  readonly selected = input.required<string>()
  readonly people = input.required<number>()
  readonly peopleChange = output<number>()
  readonly choose = output<string>()
  /** The persons of the chosen surname stand under its row; on a desktop, beside the list. */
  readonly panelInside = input(true)

  protected readonly pageSize = SURNAME_PAGE
  protected readonly totals = computed(() => {
    const { distinct, carriedByOne, withoutSurname } = this.ranking().totals
    return [
      this.texts.counted('surnames.ranking.distinct', distinct),
      ...(carriedByOne > 0 ? [this.texts.counted('surnames.ranking.single', carriedByOne)] : []),
      ...(withoutSurname > 0
        ? [this.texts.counted('surnames.ranking.without', withoutSurname)]
        : []),
    ].join(' ')
  })
  protected readonly found = computed(() => {
    const { text, total } = this.ranking()
    if (text === null) return this.texts.key('surnames.ranking.order')
    return total === 0
      ? this.texts.key('surnames.ranking.notFound', { text })
      : this.texts.counted('surnames.ranking.found', total, { text })
  })
  protected readonly pagesInAll = computed(() => Math.ceil(this.ranking().total / SURNAME_PAGE))
  protected readonly parts = computed(() => {
    const { total } = this.ranking()
    return Array.from({ length: Math.min(this.pages(), this.pagesInAll()) }, (_, page) => ({
      page,
      label: this.texts.key('surnames.ranking.part', {
        from: this.texts.number(page * SURNAME_PAGE + 1),
        to: this.texts.number(Math.min((page + 1) * SURNAME_PAGE, total)),
      }),
    }))
  })
  protected readonly shown = computed(() => {
    const { total } = this.ranking()
    return this.texts.key('lineEnds.shown', {
      shown: this.texts.number(Math.min(this.parts().length * SURNAME_PAGE, total)),
      total: this.texts.number(total),
    })
  })

  /** Brings the reader here, from a link that looks for a surname. */
  focus(): void {
    this.count().nativeElement.focus()
  }
}
