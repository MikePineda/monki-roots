import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import type { HistoryEvent } from '../../domain/history/history_event'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { eventsNear } from '../../domain/timeline/moments'
import { toScale } from '../../domain/timeline/year_scale'
import { yearText } from '../../domain/year_text'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

/** What was going on in the world around a year. */
@Component({
  selector: 'app-events-near',
  imports: [RtListComponent, RtListRowComponent, RtStackComponent, RtTextDirective, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (events().length > 0) {
      <rt-stack gap="none">
        <p rtText="label">{{ 'timeline.events' | transloco }}</p>
        <ul rt-list data-testid="timeline.events" [attr.aria-label]="'timeline.events' | transloco">
          @for (event of events(); track event.id) {
            <li>
              <div
                rt-list-row
                [heading]="event.title"
                [detail]="event.when"
                [trailing]="event.year"
              ></div>
            </li>
          }
        </ul>
      </rt-stack>
    }
  `,
})
export class EventsNear {
  private readonly texts = inject(PhraseTexts)

  readonly year = input.required<number>()
  readonly history = input.required<readonly HistoryEvent[]>()

  protected readonly events = computed(() => {
    const year = this.year()
    return eventsNear(this.history(), year).map((event) => {
      const years = toScale(event.year) - toScale(year)
      const key = years < 0 ? 'timeline.earlier' : 'timeline.later'
      const count = Math.abs(years)
      return {
        id: event.id,
        title: event.title,
        year: this.text(event.year),
        when:
          count === 0
            ? this.texts.key('timeline.sameYear')
            : this.texts.key(pluralKey(key, count, this.texts.language()), {
                count: this.number(count),
              }),
      }
    })
  })

  private text(year: number): string {
    return yearText({ year, isEstimate: false }, this.texts.language())
  }

  private number(value: number): string {
    return numberText(value, this.texts.language())
  }
}
