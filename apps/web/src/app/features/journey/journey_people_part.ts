import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { lastValue } from '../../core/last_value'
import { focusFirstLinkWhen } from '../../core/navigation/focus_when'
import { TreeStore } from '../../core/tree/tree.store'
import type { JourneyFilter } from '../../core/tree/tree_view_models'
import { personPath } from '../../domain/address/person_path'
import { rowFace } from '../../layouts/people/row_face'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtPersonRowComponent } from '../../shared/ui/person-row/person-row.component'
import { JourneyTexts } from './journey_texts'

/** One page of the persons of a step born in a country, which it asks the worker for. */
@Component({
  selector: 'app-journey-people-part',
  imports: [
    RouterLink,
    RtButtonComponent,
    RtListComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtPersonRowComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (answer.error()) {
      <rt-note icon="circle-alert" [text]="'surnames.partFailed' | transloco" />
      <button rt-button type="button" (click)="store.restart()">
        {{ 'tree.retry' | transloco }}
      </button>
    } @else if (rows(); as rows) {
      <ul rt-list [continues]="page() > 0" [attr.aria-label]="label()">
        @for (row of rows; track row.id) {
          <li>
            <a
              rt-person-row
              data-testid="journey.person"
              [routerLink]="row.link"
              [name]="row.name"
              [face]="row.face"
              [detail]="row.detail"
              [legendary]="row.legendary"
            ></a>
          </li>
        }
      </ul>
    } @else {
      <rt-loading-state [label]="'journey.loading' | transloco" />
    }
  `,
})
export class JourneyPeoplePart {
  protected readonly store = inject(TreeStore)
  private readonly texts = inject(JourneyTexts)
  private readonly faceOf = rowFace()

  readonly filter = input.required<JourneyFilter>()
  readonly generation = input.required<number>()
  readonly countryCode = input.required<string>()
  /** From 0. */
  readonly page = input.required<number>()
  readonly label = input.required<string>()
  /** Just asked for: the reader goes on from its first person. */
  readonly takesFocus = input(false)

  protected readonly answer = this.store.journeyPersons(() => ({
    ...this.filter(),
    ...{ generation: this.generation(), countryCode: this.countryCode(), page: this.page() },
  }))
  private readonly shown = lastValue(this.answer)
  protected readonly rows = computed(() =>
    this.shown()?.rows.map((row) => ({
      id: row.id,
      name: this.texts.person(row),
      face: this.faceOf(row),
      detail: this.texts.personDetail(row),
      legendary: row.legendary,
      link: personPath(this.store.slug() ?? '', row.id),
    }))
  )

  constructor() {
    focusFirstLinkWhen(() => this.takesFocus() && this.rows() !== undefined)
  }
}
