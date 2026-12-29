import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { lastValue } from '../../core/last_value'
import { focusFirstLinkWhen } from '../../core/navigation/focus_when'
import { TreeStore } from '../../core/tree/tree.store'
import { personPath } from '../../domain/address/person_path'
import { rowFace } from '../../layouts/people/row_face'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtPersonRowComponent } from '../../shared/ui/person-row/person-row.component'
import { SkyTexts } from './sky_texts'

/** One page of the persons of a constellation, which it asks the worker for. */
@Component({
  selector: 'app-constellation-part',
  imports: [
    RouterLink,
    RtButtonComponent,
    RtListComponent,
    RtPersonRowComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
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
              data-testid="sky.row"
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
      <rt-loading-state [label]="'sky.loading' | transloco" />
    }
  `,
})
export class ConstellationPart {
  protected readonly store = inject(TreeStore)
  private readonly texts = inject(SkyTexts)
  private readonly face = rowFace()

  readonly constellation = input.required<number>()
  readonly generation = input.required<number>()
  /** From 0. */
  readonly page = input.required<number>()
  readonly label = input.required<string>()
  /** Just asked for: the reader goes on from its first person. */
  readonly takesFocus = input(false)

  protected readonly answer = this.store.skyPersons(() => ({
    constellation: this.constellation(),
    generation: this.generation(),
    page: this.page(),
  }))
  private readonly shown = lastValue(this.answer)
  protected readonly rows = computed(() =>
    this.shown()?.rows.map((row) => ({
      id: row.id,
      name: this.texts.person(row),
      face: this.face(row),
      detail: this.texts.personDetail(row),
      legendary: row.legendary,
      link: personPath(this.store.slug() ?? '', row.id),
    }))
  )

  constructor() {
    focusFirstLinkWhen(() => this.takesFocus() && this.rows() !== undefined)
  }
}
