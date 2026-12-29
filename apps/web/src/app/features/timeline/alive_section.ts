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
import type { GrandparentBranch } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import type { AlivePage } from '../../core/tree/tree_view_models'
import { numberText } from '../../domain/number_text'
import { focusFirstLinkWhen } from '../../core/navigation/focus_when'
import { ALIVE_PAGE, ALIVE_PREVIEW } from '../../domain/timeline/timeline_page_size'
import { yearText } from '../../domain/year_text'
import { isDesktopWide } from '../../shared/ui/breakpoint/desktop-width'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtSectionLabelComponent } from '../../shared/ui/section-label/section-label.component'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { AlivePart } from './alive_part'
import { AliveRows } from './alive_rows'

/** Who was alive in a year: the first page, those opened after it, and the way to more. */
@Component({
  selector: 'app-alive-section',
  imports: [
    AlivePart,
    AliveRows,
    RtButtonComponent,
    RtCardComponent,
    RtSectionLabelComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      <h2 rt-section-label>{{ 'timeline.aliveTitle' | transloco: { year: yearName() } }}</h2>
      <rt-card [padding]="desktop() ? 'normal' : 'rows'">
        <app-alive-rows
          [rows]="firstRows()"
          [label]="partLabel(0)"
          [names]="names()"
          [year]="answer().year"
          [until]="until()"
        />
        @for (page of parts(); track page) {
          <app-alive-part
            [year]="answer().year"
            [page]="page"
            [label]="partLabel(page)"
            [names]="names()"
            [until]="until()"
            [takesFocus]="page === asked()"
          />
        }
      </rt-card>
      @if (pagesInAll() > 1 && !isPreview()) {
        <p rtText="label" aria-live="polite" data-testid="timeline.shown">{{ shown() }}</p>
      }
      @if (isPreview() || parts().length + 1 < pagesInAll()) {
        <rt-stack direction="row">
          <button rt-button type="button" data-testid="timeline.more" (click)="more()">
            {{
              isPreview()
                ? ('timeline.seeAll' | transloco: { count: totalText() })
                : ('lineEnds.more' | transloco)
            }}
          </button>
        </rt-stack>
      }
    </rt-stack>
  `,
})
export class AliveSection {
  private readonly texts = inject(PhraseTexts)

  readonly answer = input.required<AlivePage>()
  /** How many pages are open, 0 for the preview; an address can ask for more than there are. */
  readonly pages = input.required<number>()
  readonly names = input.required<Record<GrandparentBranch, string>>()
  /** The last year of the timeline. */
  readonly until = input.required<number>()
  readonly pagesChange = output<number>()

  protected readonly desktop = isDesktopWide()

  private readonly year = computed(() => this.answer().year)
  /** The page the button just opened; none for another year, nor on arrival. */
  protected readonly asked = linkedSignal<number, number | null>({
    source: this.year,
    computation: () => null,
  })

  protected readonly isPreview = computed(
    () => this.pages() === 0 && this.answer().total > ALIVE_PREVIEW
  )
  protected readonly firstRows = computed(() =>
    this.answer().rows.slice(0, this.isPreview() ? ALIVE_PREVIEW : undefined)
  )
  protected readonly totalText = computed(() => this.number(this.answer().total))
  protected readonly yearName = computed(() =>
    yearText({ year: this.answer().year, isEstimate: false }, this.texts.language())
  )
  protected readonly pagesInAll = computed(() => Math.ceil(this.answer().total / ALIVE_PAGE))
  protected readonly parts = computed(() =>
    Array.from(
      { length: Math.max(0, Math.min(this.pages(), this.pagesInAll()) - 1) },
      (_, at) => at + 1
    )
  )
  protected readonly shown = computed(() => {
    const { total } = this.answer()
    return this.texts.key('lineEnds.shown', {
      shown: this.number(Math.min((this.parts().length + 1) * ALIVE_PAGE, total)),
      total: this.number(total),
    })
  })

  /** The button that opened the list went away: the reader goes on from the first new person. */
  private readonly opened = linkedSignal<number, boolean>({
    source: this.year,
    computation: () => false,
  })

  constructor() {
    focusFirstLinkWhen(
      () => this.opened() && !this.isPreview(),
      () => ALIVE_PREVIEW
    )
  }

  protected partLabel(page: number): string {
    const { total, year } = this.answer()
    return this.texts.key('timeline.part', {
      from: this.number(page * ALIVE_PAGE + 1),
      to: this.number(Math.min((page + 1) * ALIVE_PAGE, total)),
      year: yearText({ year, isEstimate: false }, this.texts.language()),
    })
  }

  protected more(): void {
    if (this.isPreview()) {
      this.opened.set(true)
      this.pagesChange.emit(1)
      return
    }
    const next = this.parts().length + 1
    this.asked.set(next)
    this.pagesChange.emit(next + 1)
  }

  private number(value: number): string {
    return numberText(value, this.texts.language())
  }
}
