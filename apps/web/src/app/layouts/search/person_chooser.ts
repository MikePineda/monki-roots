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

/** Persons, each one a button that says "this is me". */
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
            [heading]="
              line.name || ((line.living ? 'thread.living' : 'thread.unnamed') | transloco)
            "
            [detail]="line | personDetails"
            [note]="line.chosen ? ('who.chosen' | transloco) : undefined"
            [action]="'who.choose' | transloco"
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
  readonly choose = output<string>()

  protected readonly lines = computed(() =>
    this.persons().map((person) => ({
      ...personLine(person, this.language(), person.kinship),
      // On a first visit the tree is seen as its root, whom nobody chose.
      chosen: this.store.hasChosenViewer() && person.id === this.store.viewer(),
    }))
  )
}
