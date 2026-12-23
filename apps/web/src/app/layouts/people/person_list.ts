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
import { PortraitStore } from '../../core/portrait/portrait.store'
import { TreeStore } from '../../core/tree/tree.store'
import type { KinshipView } from '../../core/tree/tree_view_models'
import type { PersonBrief } from '../../domain/tree/person_brief'
import { personLine } from '../../domain/tree/person_line'
import { personPath } from '../../domain/address/tree_path'
import type { Phrase } from '../../domain/phrase'
import { numberText } from '../../domain/number_text'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { PersonDetailsPipe } from './person_details.pipe'

/** `kinship` is left out where the list already says what they are. */
export type ListedPerson = PersonBrief & {
  kinship?: KinshipView
  /** Key of a sentence that has to be noticed. */
  note?: string
  /** Said quietly, after the years. */
  remarks?: readonly Phrase[]
}

/** Longer lists begin folded. */
const PERSONS_SHOWN = 12

/** Persons, each one a link to their page. */
@Component({
  selector: 'app-person-list',
  imports: [
    PersonDetailsPipe,
    RouterLink,
    RtButtonComponent,
    RtListComponent,
    RtListRowComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul rt-list [attr.aria-label]="label()">
      @for (line of shown(); track line.id) {
        <li>
          <a
            rt-list-row
            kind="person"
            data-testid="people.person"
            [routerLink]="line.link"
            [heading]="
              line.name || ((line.living ? 'thread.living' : 'thread.unnamed') | transloco)
            "
            [detail]="line | personDetails: withPlace()"
            [note]="line.note ? (line.note | transloco) : undefined"
            [legendary]="line.legendary"
            [portrait]="withPortrait() ? portraits.of(line.id) : undefined"
          ></a>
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
  protected readonly portraits = inject(PortraitStore)
  private readonly language = inject(LanguageService).language

  readonly persons = input.required<readonly ListedPerson[]>()
  readonly label = input.required<string>()
  readonly withPlace = input(false)
  /** Shows the faces of those who have a portrait. */
  readonly withPortrait = input(false)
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
        link: personPath(slug, person.id),
      }
    })
  })
}
