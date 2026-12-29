import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import type { BirthView } from '../../core/tree/tree_view_models'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtPersonRowComponent } from '../../shared/ui/person-row/person-row.component'
import { BirthTexts } from './birth_texts'

/** Some of those born in a country: when, where in it, and who they are to the viewer. */
@Component({
  selector: 'app-births-rows',
  imports: [RouterLink, RtListComponent, RtPersonRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul rt-list [continues]="continues()" [attr.aria-label]="label()">
      @for (row of shown(); track row.id) {
        <li>
          <a
            rt-person-row
            data-testid="map.person"
            [routerLink]="row.link"
            [name]="row.name"
            [face]="row.face"
            [detail]="row.detail"
            [legendary]="row.legendary"
          ></a>
        </li>
      }
    </ul>
  `,
})
export class BirthsRows {
  private readonly texts = inject(BirthTexts)

  readonly rows = input.required<readonly BirthView[]>()
  readonly label = input.required<string>()
  readonly continues = input(false)

  protected readonly shown = computed(() => this.rows().map((row) => this.texts.row(row)))
}
