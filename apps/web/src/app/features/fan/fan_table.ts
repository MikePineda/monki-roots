import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import type { FanColour } from '../../domain/fan/fan_address'
import type { FanColouring } from '../../domain/fan/fan_colouring'
import type { FanPlace } from '../../domain/fan/fan_places'
import { personPath } from '../../domain/address/person_path'
import { shortKinship } from '../../domain/tree/kinship_phrase'
import { personYears } from '../../domain/tree/person_line'
import { RtBranchMarkerComponent } from '../../shared/ui/branch/branch-marker.component'
import { RtTableComponent } from '../../shared/ui/table/table.component'
import { RtTableGroupComponent } from '../../shared/ui/table/table-group.component'
import { RtTablePersonComponent } from '../../shared/ui/table/table-person.component'
import { RtTableYearsComponent } from '../../shared/ui/table/table-years.component'
import { FanTexts } from './fan_texts'
import { isSaidToLive } from '../../domain/tree/said_to_live'

/** The same places as the chart, one row each, generation by generation. */
@Component({
  selector: 'app-fan-table',
  imports: [
    RouterLink,
    RtBranchMarkerComponent,
    RtTableComponent,
    RtTableGroupComponent,
    RtTablePersonComponent,
    RtTableYearsComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table rt-table data-testid="fan.table" [attr.aria-label]="'fan.tableLabel' | transloco">
      <thead>
        <tr>
          <th scope="col">{{ 'fan.nameColumn' | transloco }}</th>
          <th scope="col">{{ 'fan.yearsColumn' | transloco }}</th>
          <th scope="col">{{ 'fan.colour.' + colour() | transloco }}</th>
        </tr>
      </thead>
      @for (group of groups(); track group.generation) {
        <tbody>
          <tr rt-table-group [columns]="3" [heading]="group.heading" [detail]="group.detail"></tr>
          @for (row of group.rows; track row.position) {
            <tr data-testid="fan.row" [attr.data-position]="row.position">
              <th scope="row">
                <a
                  rt-table-person
                  [routerLink]="row.link"
                  [name]="row.name"
                  [detail]="row.relation"
                  [legendary]="row.legendary"
                ></a>
              </th>
              <td rt-table-years [years]="row.years"></td>
              <td>
                @if (row.slot) {
                  <rt-branch-marker [slot]="row.slot" />
                }
                {{ row.value }}
              </td>
            </tr>
          }
        </tbody>
      }
    </table>
  `,
})
export class FanTable {
  private readonly texts = inject(FanTexts)

  readonly places = input.required<readonly FanPlace[]>()
  readonly colouring = input.required<FanColouring>()
  readonly colour = input.required<FanColour>()
  readonly slug = input.required<string>()

  protected readonly groups = computed(() => {
    const generations = new Map<number, FanPlace[]>()
    for (const place of this.places()) {
      const others = generations.get(place.generation)
      if (others) others.push(place)
      else generations.set(place.generation, [place])
    }
    return [...generations].map(([generation, places]) => ({
      generation,
      heading: this.texts.key(`fan.generation.${generation}`),
      detail:
        generation === 0
          ? undefined
          : this.texts.key('fan.knownOf', {
              known: this.texts.count(places.length),
              total: this.texts.count(2 ** generation),
            }),
      rows: places.map((place) => this.row(place)),
    }))
  })

  private row({ position, person, slot, repeated }: FanPlace) {
    const { texts } = this
    const language = texts.language()
    const [years] = personYears(person, language)
    const relation = texts.say(shortKinship(person.kinship, language))
    return {
      position,
      name: texts.name(person),
      relation: repeated ? `${relation} · ${texts.key('fan.repeatedShort')}` : relation,
      legendary: person.reliability === 'legendary',
      years: years ? texts.say(years) : isSaidToLive(person) ? texts.key('fan.livingYears') : '',
      value: texts.say(this.colouring().markAt(position).value),
      slot: this.colour() === 'grandparent' ? slot : null,
      link: personPath(this.slug(), person.id),
    }
  }
}
