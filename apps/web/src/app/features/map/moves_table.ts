import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { OriginsPeriod } from '../../core/tree/tree_view_models'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTableComponent } from '../../shared/ui/table/table.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { CountryTexts } from './country_texts'

/** Every move from the country of a parent to the one of a child, also those the map leaves out. */
@Component({
  selector: 'app-moves-table',
  imports: [RtCardComponent, RtStackComponent, RtTableComponent, RtTextDirective, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-card inPanel data-testid="map.moves" [label]="'map.layer.moves' | transloco">
      <rt-stack gap="sm">
        <p rtText="label">{{ 'map.movesHelp' | transloco }}</p>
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
      </rt-stack>
    </rt-card>
  `,
})
export class MovesTable {
  private readonly texts = inject(CountryTexts)

  readonly period = input.required<OriginsPeriod>()

  protected readonly moves = computed(() =>
    this.period().moves.map(({ from, to, count }) => ({
      key: `${from}-${to}`,
      from: this.texts.name(from),
      to: this.texts.name(to),
      count: this.texts.number(count),
    }))
  )
}
