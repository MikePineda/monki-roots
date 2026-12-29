import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { JourneyRow } from '../../domain/journey/journey_row'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTableComponent } from '../../shared/ui/table/table.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { JourneyTexts } from './journey_texts'

/** Every step in one table. */
@Component({
  selector: 'app-journey-table',
  imports: [RtCardComponent, RtStackComponent, RtTableComponent, RtTextDirective, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-card>
      <table rt-table data-testid="journey.table" [attr.aria-label]="'journey.table' | transloco">
        <thead>
          <tr>
            <th scope="col">{{ 'journey.column.generation' | transloco }}</th>
            <th scope="col">{{ 'journey.column.known' | transloco }}</th>
            <th scope="col">{{ 'journey.column.countries' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (line of lines(); track line.generation) {
            <tr>
              <th scope="row">
                <rt-stack gap="none">
                  <span>{{ line.generation }}</span>
                  <span rtText="caption" rtTextTone="secondary">{{ line.year }}</span>
                </rt-stack>
              </th>
              <td>
                <rt-stack gap="none">
                  <span>{{ line.known }}</span>
                  <span rtText="caption" rtTextTone="secondary">{{ line.located }}</span>
                </rt-stack>
              </td>
              <td>
                <rt-stack gap="none">
                  <span>{{ line.countries }}</span>
                  @for (country of line.largest; track country) {
                    <span rtText="caption" rtTextTone="secondary">{{ country }}</span>
                  }
                </rt-stack>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </rt-card>
  `,
})
export class JourneyTable {
  private readonly texts = inject(JourneyTexts)

  readonly rows = input.required<readonly JourneyRow[]>()

  protected readonly lines = computed(() =>
    this.rows().map((row) => ({
      generation: this.texts.number(row.generation),
      year: this.texts.year(row),
      known: this.texts.number(row.known),
      located: this.texts.key('journey.located', { count: this.texts.number(row.located) }),
      countries: this.texts.number(row.countries.length),
      largest: this.texts.largest(row),
    }))
  )
}
