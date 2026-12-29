import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { Gender } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import type { PersonSheet } from '../../core/tree/tree_view_models'
import { personPath } from '../../domain/address/person_path'
import { numberText } from '../../domain/number_text'
import { familyWord, isOfTheViewer, type FamilyGroup } from '../../domain/tree/family_word'
import type { RelativeView } from '../../domain/tree/person_sheet'
import { siblingRow } from '../../domain/tree/sibling_row'
import { personFaces } from '../../layouts/people/person_faces'
import { PERSONS_SHOWN, PersonList, type ListedPerson } from '../../layouts/people/person_list'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtFamilyFigureComponent } from '../../shared/ui/family-figure/family-figure.component'
import type { FigureGroup } from '../../shared/ui/family-figure/figure-group'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtSizedComponent } from '../../shared/ui/sized/sized.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'

type Relative = ListedPerson & { gender: Gender }
interface Group {
  id: string
  title: string
  persons: Relative[]
}

/**
 * Parents, whoever they had children with, children, siblings and whoever the tree calls a
 * partner without children. A phone draws the first three as a figure of faces; a desktop
 * has the width to list them with their years and places. The tree has no marriage records,
 * so nobody is called a wife or a husband.
 */
@Component({
  selector: 'app-person-family',
  imports: [
    PersonList,
    RtButtonComponent,
    RtCardComponent,
    RtFamilyFigureComponent,
    RtNoteComponent,
    RtSizedComponent,
    RtStackComponent,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack data-testid="person.family">
      <rt-sized>
        <ng-template #phone>
          @if (hasFigure()) {
            <rt-card data-testid="person.figure" [label]="'person.family' | transloco">
              <rt-family-figure
                testId="person"
                [person]="self()"
                [parents]="figure('parents')"
                [coParents]="figure('coParents')"
                [children]="figure('children')"
              />
              @if (childrenAreFolded() !== null) {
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
                    {{ 'person.showAll' | transloco: { count: childrenAreFolded() } }}
                  }
                </button>
              }
            </rt-card>
          }
        </ng-template>
        <ng-template #desktop>
          <rt-stack>
            @for (group of closest(); track group.id) {
              <rt-card
                padding="rows"
                [attr.data-testid]="'person.' + group.id"
                [label]="group.title | transloco"
              >
                <app-person-list
                  [persons]="group.persons"
                  [label]="group.title | transloco"
                  [withPlace]="true"
                  [folds]="true"
                />
              </rt-card>
            }
          </rt-stack>
        </ng-template>
      </rt-sized>
      @for (group of others(); track group.id) {
        <rt-card
          padding="rows"
          [attr.data-testid]="'person.' + group.id"
          [label]="group.title | transloco: { count: group.count }"
        >
          <app-person-list
            [persons]="group.persons"
            [label]="group.title | transloco: { count: group.count }"
            [withPlace]="true"
            [folds]="true"
          />
        </rt-card>
      }
      @if (sheet().parents.length === 0 && !sheet().living) {
        <rt-note
          icon="feather"
          tone="plain"
          data-testid="person.noParents"
          [text]="'person.noParents' | transloco"
        />
      }
      @if (mayHaveChildrenOutside()) {
        <rt-note
          icon="users"
          tone="plain"
          data-testid="person.noChildren"
          [text]="'person.noChildren' | transloco"
        />
      }
    </rt-stack>
  `,
})
export class PersonFamily {
  private readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)
  private readonly faces = personFaces()
  private readonly language = this.texts.language

  readonly sheet = input.required<PersonSheet>()

  /** What each of them is to the viewer, which the sheet does not say. */
  private readonly related = lastValue(
    this.store.persons(() => {
      const { parents, coParents, children } = this.sheet()
      return [...parents, ...coParents, ...children].map(({ id }) => id)
    })
  )
  private readonly kinships = computed(
    () => new Map(this.related()?.map(({ id, kinship }) => [id, kinship]))
  )

  /** Those of the figure. */
  protected readonly closest = computed<Group[]>(() => {
    const { parents, coParents, children, examplePaths } = this.sheet()
    const onThePath = new Set(examplePaths.map((path) => path.at(-2)?.id))
    const kinshipOf = ({ id }: { id: string }) => {
      const kinship = this.kinships().get(id)
      // Of anybody else the title of the list says enough.
      return isOfTheViewer(kinship) ? { kinship } : {}
    }
    const relative = (person: RelativeView) => ({
      ...person,
      ...kinshipOf(person),
      note: onThePath.has(person.id) ? 'person.leadsHere' : lineageNote(person),
    })
    const groups: Group[] = [
      { id: 'parents', title: 'person.parents', persons: parents.map(relative) },
      {
        ...{ id: 'coParents', title: 'person.coParents' },
        persons: coParents.map((person) => ({ ...person, ...kinshipOf(person) })),
      },
      { id: 'children', title: 'person.children', persons: children.map(relative) },
    ]
    return groups.filter(({ persons }) => persons.length > 0)
  })
  protected readonly others = computed(() => {
    const { siblings, partners, coParents } = this.sheet()
    const withChildren = new Set(coParents.map(({ id }) => id))
    const groups: Group[] = [
      {
        ...{ id: 'siblings', title: 'person.siblings' },
        persons: siblings.map((sibling) => siblingRow(sibling, this.language())),
      },
      {
        ...{ id: 'partners', title: 'person.partners' },
        persons: partners.filter(({ id }) => !withChildren.has(id)),
      },
    ]
    return groups
      .filter(({ persons }) => persons.length > 0)
      .map((group) => ({ ...group, count: numberText(group.persons.length, this.language()) }))
  })

  protected readonly hasFigure = computed(() => this.closest().length > 0)
  protected readonly self = computed(() => {
    const sheet = this.sheet()
    const { faces } = this
    return {
      name: faces.shortNameOf(sheet),
      face: faces.faceOf(sheet, faces.branchOf(sheet.kinship)?.slot),
    }
  })

  /** All of the children, and not only the first ones. */
  protected readonly open = linkedSignal({ source: this.sheet, computation: () => false })
  /** How many there are, when they do not all fit at first. */
  protected readonly childrenAreFolded = computed(() => {
    const { length } = this.sheet().children
    return length > PERSONS_SHOWN ? numberText(length, this.language()) : null
  })

  protected figure(id: FamilyGroup): FigureGroup | null {
    const group = this.closest().find((one) => one.id === id)
    if (group === undefined) return null
    const { faces, texts } = this
    const isFolded = id === 'children' && this.childrenAreFolded() !== null && !this.open()
    const persons = isFolded ? group.persons.slice(0, PERSONS_SHOWN) : group.persons
    return {
      id,
      label: texts.key(group.title),
      people: persons.map((person) => {
        // The way through one of them is said over the figure, name by name.
        const note = person.note === 'person.leadsHere' ? undefined : person.note
        return {
          id: person.id,
          name: faces.shortNameOf(person),
          fullName: faces.nameOf(person),
          relation: texts.say(familyWord(id, { ...person, note }, this.language())),
          face: faces.faceOf(person, faces.branchOf(person.kinship)?.slot),
          link: personPath(this.store.slug() ?? '', person.id) ?? undefined,
          legendary: person.reliability === 'legendary',
        }
      }),
    }
  }

  /** Only of the living: nobody can invite the children of the dead without knowing of them. */
  protected readonly mayHaveChildrenOutside = computed(() => {
    const { living, children, kinship } = this.sheet()
    return (
      living &&
      children.length === 0 &&
      kinship.value.kind !== 'self' &&
      this.store.takesOutsiders()
    )
  })
}

/** A second set of parents is told apart from the one the tree follows. */
function lineageNote({ lineage, preferred }: RelativeView): string | undefined {
  if (lineage === 'adoptive') return 'person.adoptive'
  if (lineage === 'step') return 'person.stepParent'
  return preferred ? undefined : 'person.otherRecord'
}
