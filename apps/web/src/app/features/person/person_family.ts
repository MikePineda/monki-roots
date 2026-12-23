import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { LanguageService } from '../../core/i18n/language.service'
import type { PersonSheet } from '../../core/tree/tree_view_models'
import { numberText } from '../../domain/number_text'
import type { RelativeView } from '../../domain/tree/person_sheet'
import { siblingRow } from '../../domain/tree/sibling_row'
import { PersonList, type ListedPerson } from '../../layouts/people/person_list'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtSectionComponent } from '../../shared/ui/section/section.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

/**
 * Parents, siblings, whoever they had children with, and children. The tree has no
 * marriage records, so nobody is called a wife or a husband.
 */
@Component({
  selector: 'app-person-family',
  imports: [
    PersonList,
    RtNoteComponent,
    RtSectionComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-section data-testid="person.family" [heading]="'person.family' | transloco">
      <rt-stack gap="lg">
        @for (group of groups(); track group.id) {
          <rt-stack gap="none" [attr.data-testid]="'person.' + group.id">
            <h3 rtText="label">{{ group.title | transloco: { count: group.count } }}</h3>
            <app-person-list
              [persons]="group.persons"
              [label]="group.title | transloco: { count: group.count }"
              [withPlace]="true"
              [folds]="true"
            />
          </rt-stack>
        }
        @if (sheet().parents.length === 0 && !sheet().living) {
          <rt-note
            icon="feather"
            data-testid="person.noParents"
            [text]="'person.noParents' | transloco"
          />
        }
      </rt-stack>
    </rt-section>
  `,
})
export class PersonFamily {
  private readonly language = inject(LanguageService).language

  readonly sheet = input.required<PersonSheet>()

  protected readonly groups = computed(() => {
    const { parents, coParents, partners, children, siblings, examplePaths } = this.sheet()
    const onThePath = new Set(examplePaths.map((path) => path.at(-2)?.id))
    const relative = (person: RelativeView): ListedPerson => ({
      ...person,
      note: onThePath.has(person.id) ? 'person.leadsHere' : lineageNote(person),
    })
    const withChildren = new Set(coParents.map(({ id }) => id))
    const childless = partners.filter(({ id }) => !withChildren.has(id))
    const groups: { id: string; title: string; persons: ListedPerson[] }[] = [
      { id: 'parents', title: 'person.parents', persons: parents.map(relative) },
      {
        ...{ id: 'siblings', title: 'person.siblings' },
        persons: siblings.map((sibling) => siblingRow(sibling, this.language())),
      },
      { id: 'coParents', title: 'person.coParents', persons: coParents },
      { id: 'partners', title: 'person.partners', persons: childless },
      { id: 'children', title: 'person.children', persons: children.map(relative) },
    ]
    return groups
      .filter(({ persons }) => persons.length > 0)
      .map((group) => ({ ...group, count: numberText(group.persons.length, this.language()) }))
  })
}

/** A second set of parents is told apart from the one the tree follows. */
function lineageNote({ lineage, preferred }: RelativeView): string | undefined {
  if (lineage === 'adoptive') return 'person.adoptive'
  if (lineage === 'step') return 'person.stepParent'
  return preferred ? undefined : 'person.otherRecord'
}
