import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { lastValue } from '../../core/last_value'
import { focusFirstLinkWhen } from '../../core/navigation/focus_when'
import { TreeStore } from '../../core/tree/tree.store'
import { personPath } from '../../domain/address/person_path'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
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
    RtListRowComponent,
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
              rt-list-row
              kind="person"
              data-testid="surnames.carrier"
              [routerLink]="row.link"
              [heading]="row.name"
              [detail]="row.detail"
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

  readonly key = input.required<string>()
  /** From 0. */
  readonly page = input.required<number>()
  readonly label = input.required<string>()
  /** Just asked for: the reader goes on from its first person. */
  readonly takesFocus = input(false)

  protected readonly answer = this.store.surnameCarriers(() => ({
    key: this.key(),
    page: this.page(),
  }))
  private readonly shown = lastValue(this.answer)
  protected readonly rows = computed(() => {
    const page = this.shown()
    return page?.rows.map((row) => ({
      id: row.id,
      name: this.texts.person(row),
      detail: [
        ...this.texts.details(row),
        ...(row.surname === page.surname
          ? []
          : [this.texts.key('surnames.carriers.written', { surname: row.surname })]),
      ].join(' · '),
      branch: this.texts.branch(row.branch),
      legendary: row.legendary,
      link: personPath(this.store.slug() ?? '', row.id),
    }))
  })

  constructor() {
    focusFirstLinkWhen(() => this.takesFocus() && this.rows() !== undefined)
  }
}
