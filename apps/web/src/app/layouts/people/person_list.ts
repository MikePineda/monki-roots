import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { LanguageService } from '../../core/i18n/language.service'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import type { KinshipView } from '../../core/tree/tree_view_models'
import type { PersonBrief } from '../../domain/tree/person_brief'
import { personLine } from '../../domain/tree/person_line'
import { personPath } from '../../domain/address/person_path'
import type { Phrase } from '../../domain/phrase'
import { numberText } from '../../domain/number_text'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtPersonRowComponent } from '../../shared/ui/person-row/person-row.component'
import { PersonDetailsPipe } from './person_details.pipe'
import { personFaces } from './person_faces'

/** `kinship` is left out where the list already says what they are. */
export type ListedPerson = PersonBrief & {
  kinship?: KinshipView
  /** Key of a sentence that has to be noticed. */
  note?: string
  /** Said quietly, after the years. */
  remarks?: readonly Phrase[]
}

/** Longer lists begin folded. */
export const PERSONS_SHOWN = 12

/** Persons with their faces, each one a link to their page. It goes in an `rt-card` of rows. */
@Component({
  selector: 'app-person-list',
  imports: [
    PersonDetailsPipe,
    RouterLink,
    RtButtonComponent,
    RtListComponent,
    RtPersonRowComponent,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul rt-list [attr.aria-label]="label()">
      @for (line of shown(); track line.id) {
        <li>
          @if (line.link) {
            <a
              rt-person-row
              data-testid="people.person"
              [routerLink]="line.link"
              [name]="line.name || (line.placeholder | transloco)"
              [face]="line.face"
              [detail]="line | personDetails: withPlace()"
              [note]="line.note ? (line.note | transloco) : undefined"
              [legendary]="line.legendary"
            ></a>
          } @else {
            <!-- Somebody who is not in the tree has no page. -->
            <div
              rt-person-row
              data-testid="people.person"
              [name]="line.name || (line.placeholder | transloco)"
              [face]="line.face"
              [detail]="line | personDetails: withPlace()"
              [note]="line.note ? (line.note | transloco) : undefined"
            ></div>
          }
        </li>
      }
    </ul>
    @if (isLong()) {
      <button
        rt-button
        type="button"
        variant="text"
        data-testid="people.all"
        [attr.aria-expanded]="open()"
        (click)="open.set(!open())"
      >
        @if (open()) {
          {{ 'person.showLess' | transloco }}
        } @else {
          {{ 'person.showAll' | transloco: { count: total() } }}
        }
      </button>
    }
  `,
})
export class PersonList {
  private readonly store = inject(TreeStore)
  private readonly faces = personFaces()
  private readonly language = inject(LanguageService).language

  readonly persons = input.required<readonly ListedPerson[]>()
  readonly label = input.required<string>()
  readonly withPlace = input(false)
  /** Folds a long list behind "show all". */
  readonly folds = input(false)

  protected readonly open = linkedSignal({ source: this.persons, computation: () => false })
  protected readonly isLong = computed(() => this.folds() && this.persons().length > PERSONS_SHOWN)
  protected readonly total = computed(() => numberText(this.persons().length, this.language()))
  protected readonly shown = computed(() => {
    const all = this.persons()
    const slug = this.store.slug() ?? ''
    const shown = this.isLong() && !this.open() ? all.slice(0, PERSONS_SHOWN) : all
    return shown.map((person) => {
      const line = personLine(person, this.language(), person.kinship)
      return {
        ...line,
        details: [...line.details, ...(person.remarks ?? [])],
        note: person.note,
        face: this.faces.faceOf(person, this.faces.branchOf(person.kinship)?.slot),
        link: personPath(slug, person.id),
      }
    })
  })
}
