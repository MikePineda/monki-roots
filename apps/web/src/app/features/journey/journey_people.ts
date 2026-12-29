import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { JourneyFilter } from '../../core/tree/tree_view_models'
import { JOURNEY_PAGE } from '../../domain/journey/journey_page_size'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { JourneyPeoplePart } from './journey_people_part'
import { JourneyTexts } from './journey_texts'

/** The persons of a step who were born in one country, a page at a time. */
@Component({
  selector: 'app-journey-people',
  imports: [JourneyPeoplePart, RtButtonComponent, RtCardComponent, RtStackComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      <rt-card inPanel padding="rows">
        <rt-stack gap="none">
          @for (part of parts(); track part.page) {
            <app-journey-people-part
              [filter]="filter()"
              [generation]="generation()"
              [countryCode]="countryCode()"
              [page]="part.page"
              [label]="part.label"
              [takesFocus]="part.page > 0 && part.page === pages() - 1"
            />
          }
        </rt-stack>
      </rt-card>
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
  `,
})
export class JourneyPeople {
  private readonly texts = inject(JourneyTexts)

  readonly filter = input.required<JourneyFilter>()
  readonly generation = input.required<number>()
  readonly countryCode = input.required<string>()
  /** How many they are. */
  readonly total = input.required<number>()

  /** Another step, country or filter starts from its first page. */
  protected readonly pages = linkedSignal<unknown, number>({
    source: () => [this.filter(), this.generation(), this.countryCode()],
    computation: () => 1,
  })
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
