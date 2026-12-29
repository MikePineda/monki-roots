import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { LanguageService } from '../../core/i18n/language.service'
import { PortraitStore } from '../../core/portrait/portrait.store'
import { TreeStore } from '../../core/tree/tree.store'
import type { RelatedPerson } from '../../core/tree/tree_view_models'
import { personLine } from '../../domain/tree/person_line'
import { PersonDetailsPipe } from '../people/person_details.pipe'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'

/**
 * Persons, each one a button that says "this is me". What they are to the viewer is told
 * once somebody answered: until then the tree is seen as its root, and "tu padre" would
 * speak as the root to whoever is reading.
 */
@Component({
  selector: 'app-person-chooser',
  imports: [PersonDetailsPipe, RtListComponent, RtListRowComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul rt-list [attr.aria-label]="label()">
      @for (line of lines(); track line.id) {
        <li>
          <button
            rt-list-row
            kind="person"
            type="button"
            data-testid="who.person"
            [heading]="line.name || (line.placeholder | transloco)"
            [detail]="line | personDetails"
            [note]="line.chosen ? ('who.chosen' | transloco) : undefined"
            [action]="action() ?? ('who.choose' | transloco)"
            [legendary]="line.legendary"
            [selected]="line.chosen"
            [portrait]="portraits.of(line.id)"
            (click)="choose.emit(line.id)"
          ></button>
        </li>
      }
    </ul>
  `,
})
export class PersonChooser {
  private readonly store = inject(TreeStore)
  protected readonly portraits = inject(PortraitStore)
  private readonly language = inject(LanguageService).language

  readonly persons = input.required<readonly RelatedPerson[]>()
  readonly label = input.required<string>()
  /** What choosing a row says, when it is not "this is me". */
  readonly action = input<string>()
  readonly choose = output<string>()

  protected readonly lines = computed(() => {
    const isAnswered = this.store.hasChosenViewer()
    // A row that says something else than "this is me" does not say who looks at the tree.
    const marks = isAnswered && this.action() === undefined
    return this.persons().map((person) => ({
      ...personLine(person, this.language(), isAnswered ? person.kinship : undefined),
      chosen: marks && person.id === this.store.viewer(),
    }))
  })
}
