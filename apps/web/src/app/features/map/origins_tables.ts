import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { OriginsPeriod } from '../../core/tree/tree_view_models'
import { RtSectionComponent } from '../../shared/ui/section/section.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTableComponent } from '../../shared/ui/table/table.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { CountryTexts } from './country_texts'

/** Everything the map shows of a stretch of time, and every move it leaves out. */
@Component({
  selector: 'app-origins-tables',
  imports: [RtSectionComponent, RtStackComponent, RtTableComponent, RtTextDirective, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-section [heading]="'map.ranking' | transloco">
      <table rt-table data-testid="map.table" [attr.aria-label]="'map.ranking' | transloco">
        <thead>
          <tr>
            <th scope="col">{{ 'map.column.country' | transloco }}</th>
            <th scope="col">{{ 'map.column.certain' | transloco }}</th>
            <th scope="col">{{ 'map.column.approximate' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of countries(); track row.code) {
            <tr>
              <th scope="row">
                <rt-stack gap="none">
                  <span>{{ row.name }}</span>
                  <span rtText="caption" rtTextTone="secondary">{{ row.years }}</span>
                </rt-stack>
              </th>
              <td>{{ row.certain }}</td>
              <td>{{ row.approximate }}</td>
            </tr>
          }
        </tbody>
      </table>
    </rt-section>
    <rt-section data-testid="map.moves" [heading]="'map.layer.moves' | transloco">
      <p rtText="body" rtTextTone="secondary">{{ 'map.movesHelp' | transloco }}</p>
      @if (moves().length > 0) {
        <table
          rt-table
          data-testid="map.movesTable"
          [attr.aria-label]="'map.layer.moves' | transloco"
        >
          <thead>
            <tr>
              <th scope="col">{{ 'map.column.from' | transloco }}</th>
              <th scope="col">{{ 'map.column.to' | transloco }}</th>
              <th scope="col">{{ 'map.column.moves' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of moves(); track row.key) {
              <tr>
                <th scope="row">{{ row.from }}</th>
                <td>{{ row.to }}</td>
                <td>{{ row.count }}</td>
              </tr>
            }
          </tbody>
        </table>
      } @else {
        <p rtText="body">{{ 'map.noMoves' | transloco }}</p>
      }
    </rt-section>
  `,
})
export class OriginsTables {
  private readonly texts = inject(CountryTexts)

  readonly period = input.required<OriginsPeriod>()

  protected readonly countries = computed(() =>
    this.period().countries.map((country) => ({
      code: country.countryCode,
      name: this.texts.name(country.countryCode),
      certain: this.texts.number(country.certain),
      approximate: this.texts.number(country.approximate),
      years: this.texts.years(country),
    }))
  )
  protected readonly moves = computed(() =>
    this.period().moves.map(({ from, to, count }) => ({
      key: `${from}-${to}`,
      from: this.texts.name(from),
      to: this.texts.name(to),
      count: this.texts.number(count),
    }))
  )
}
