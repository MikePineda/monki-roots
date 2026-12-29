import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { lastValue } from '../../core/last_value'
import { focusFirstLinkWhen } from '../../core/navigation/focus_when'
import { TreeStore } from '../../core/tree/tree.store'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import { rowFace } from '../../layouts/people/row_face'
import { personPath } from '../../domain/address/person_path'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtPersonRowComponent } from '../../shared/ui/person-row/person-row.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { SurnameTexts } from './surname_texts'

/** One page of those who carry a surname, which it asks the worker for. */
@Component({
  selector: 'app-surname-carriers-part',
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
              data-testid="surnames.carrier"
              [routerLink]="row.link"
              [name]="row.name"
              [face]="row.face"
              [detail]="row.detail"
              [remark]="row.note"
              [branch]="row.branch"
              [legendary]="row.legendary"
            ></a>
          </li>
        }
      </ul>
    } @else {
      <rt-loading-state [label]="'surnames.loading' | transloco" />
    }
  `,
})
export class SurnameCarriersPart {
  protected readonly store = inject(TreeStore)
  private readonly texts = inject(SurnameTexts)
  private readonly face = rowFace()

  readonly key = input.required<string>()
  /** From 0. */
  readonly page = input.required<number>()
  readonly label = input.required<string>()
  /** Just asked for: the reader goes on from its first person. */
  readonly takesFocus = input(false)
  /** Only the nearest ones. */
  readonly limit = input<number>()

  protected readonly answer = this.store.surnameCarriers(() => ({
    key: this.key(),
    page: this.page(),
  }))
  private readonly shown = lastValue(this.answer)
  protected readonly rows = computed(() => {
    const page = this.shown()
    return page?.rows.slice(0, this.limit()).map((row) => ({
      id: row.id,
      name: this.texts.person(row),
      face: this.face(row, row.branch ? GRANDPARENT_SLOTS[row.branch] : undefined),
      ...this.texts.details(
        row,
        ...(row.surname === page.surname
          ? []
          : [this.texts.key('surnames.carriers.written', { surname: row.surname })])
      ),
      branch: this.texts.branch(row.branch),
      legendary: row.legendary,
      link: personPath(this.store.slug() ?? '', row.id),
    }))
  })

  constructor() {
    focusFirstLinkWhen(() => this.takesFocus() && this.rows() !== undefined)
  }
}
