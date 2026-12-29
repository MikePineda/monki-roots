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
import type { LineEndList } from '../../core/tree/tree_view_models'
import { LINE_ENDS_PAGE, LINE_ENDS_PREVIEW } from '../../domain/line_ends/line_ends_address'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { LineEndsPart } from './line_ends_part'

/** One of the two lists: how many there are, those already open, and the way to more. */
@Component({
  selector: 'app-line-ends-section',
  imports: [
    LineEndsPart,
    RtButtonComponent,
    RtCardComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      <p rtText="label" aria-live="polite" [attr.data-testid]="'lineEnds.' + list() + 'Count'">
        {{ count() }}
      </p>
      <rt-card padding="rows">
        @for (part of parts(); track part.page) {
          <app-line-ends-part
            [list]="list()"
            [branch]="branch()"
            [page]="part.page"
            [label]="part.label"
            [names]="names()"
            [preview]="isPreview()"
            [focusAt]="asked()?.page === part.page ? (asked()?.row ?? null) : null"
          />
        }
      </rt-card>
      @if (parts().length > 1 || (!isPreview() && total() > pageSize)) {
        <p rtText="label" aria-live="polite" [attr.data-testid]="'lineEnds.' + list() + 'Shown'">
          {{ shown() }}
        </p>
      }
      @if (isPreview() || pages() < pagesInAll()) {
        <rt-stack direction="row">
          <button
            rt-button
            type="button"
            [attr.data-testid]="'lineEnds.' + list() + 'More'"
            (click)="more()"
          >
            {{
              isPreview()
                ? ('lineEnds.seeAll' | transloco: { count: totalText() })
                : ('lineEnds.more' | transloco)
            }}
          </button>
        </rt-stack>
      }
    </rt-stack>
  `,
})
export class LineEndsSection {
  private readonly texts = inject(PhraseTexts)

  readonly list = input.required<LineEndList>()
  readonly branch = input.required<GrandparentBranch | null>()
  /** Persons in the list, by this grandparent if one is chosen. */
  readonly total = input.required<number>()
  /** How many pages are open, 0 for the preview; an address can ask for more than there are. */
  readonly pages = input.required<number>()
  readonly names = input.required<Record<GrandparentBranch, string>>()
  readonly pagesChange = output<number>()

  protected readonly pageSize = LINE_ENDS_PAGE
  /** The first person the button just opened; none after another choice, nor on arrival. */
  protected readonly asked = linkedSignal<
    GrandparentBranch | null,
    { page: number; row: number } | null
  >({
    source: this.branch,
    computation: () => null,
  })

  protected readonly pagesInAll = computed(() => Math.ceil(this.total() / LINE_ENDS_PAGE))
  protected readonly isPreview = computed(
    () => this.pages() === 0 && this.total() > LINE_ENDS_PREVIEW
  )
  protected readonly parts = computed(() =>
    Array.from({ length: Math.min(Math.max(this.pages(), 1), this.pagesInAll()) }, (_, page) => ({
      page,
      label: this.texts.key('lineEnds.part', {
        from: this.number(page * LINE_ENDS_PAGE + 1),
        to: this.number(Math.min((page + 1) * LINE_ENDS_PAGE, this.total())),
      }),
    }))
  )
  protected readonly count = computed(() => {
    const total = this.total()
    const text =
      total === 0
        ? this.texts.key('lineEnds.nobody')
        : this.texts.key(pluralKey(`lineEnds.${this.list()}`, total, this.texts.language()), {
            count: this.number(total),
          })
    const branch = this.branch()
    return branch === null
      ? text
      : this.texts.key('lineEnds.through', { name: this.names()[branch], text })
  })
  protected readonly shown = computed(() =>
    this.texts.key('lineEnds.shown', {
      shown: this.number(Math.min(this.parts().length * LINE_ENDS_PAGE, this.total())),
      total: this.number(this.total()),
    })
  )

  protected readonly totalText = computed(() => this.number(this.total()))

  protected more(): void {
    const next = this.isPreview() ? 0 : this.parts().length
    this.asked.set({ page: next, row: this.isPreview() ? LINE_ENDS_PREVIEW : 0 })
    this.pagesChange.emit(next + 1)
  }

  private number(value: number): string {
    return numberText(value, this.texts.language())
  }
}
