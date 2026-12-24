import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeStore } from '../../core/tree/tree.store'
import type { FamilyTreePerson } from '../../core/tree/tree_view_models'
import { personLine } from '../../domain/tree/person_line'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtSheetComponent } from '../../shared/ui/sheet/sheet.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { FamilyTreeTexts } from './family_tree_texts'

/** The parents of another record: the drawing follows the preferred ones, and these are a tap away. */
@Component({
  selector: 'app-other-parents-sheet',
  imports: [
    RtListComponent,
    RtListRowComponent,
    RtSheetComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-sheet
      data-testid="familyTree.parents"
      [heading]="'familyTree.otherParents' | transloco"
      [closeLabel]="'more.dismiss' | transloco"
      [open]="child() !== null"
      (openChange)="dismiss.emit()"
    >
      <rt-stack gap="sm">
        <p rtText="body">{{ 'familyTree.otherParentsText' | transloco }}</p>
        <ul rt-list [attr.aria-label]="'familyTree.otherParents' | transloco">
          @for (parent of parents(); track parent.id) {
            <li>
              <button
                rt-list-row
                type="button"
                kind="person"
                data-testid="familyTree.parent"
                [heading]="parent.name"
                [detail]="parent.detail"
                [note]="parent.note"
                [legendary]="parent.legendary"
                (click)="choose.emit(parent.id)"
              ></button>
            </li>
          }
        </ul>
      </rt-stack>
    </rt-sheet>
  `,
})
export class OtherParentsSheet {
  private readonly store = inject(TreeStore)
  private readonly texts = inject(FamilyTreeTexts)

  /** Whose parents; `null` closes it. */
  readonly child = input.required<Pick<FamilyTreePerson, 'id'> | null>()
  readonly choose = output<string>()
  readonly dismiss = output<void>()

  private readonly sheet = this.store.person(() => this.child()?.id)

  protected readonly parents = computed(() => {
    const { phrases } = this.texts
    const parents = (this.sheet.hasValue() && this.sheet.value()?.parents) || []
    return parents
      .filter(({ preferred }) => !preferred)
      .map((parent) => ({
        id: parent.id,
        name: this.texts.name(parent),
        ...(({ details, legendary }) => ({
          detail: details.map((phrase) => phrases.say(phrase)).join(' · '),
          legendary,
        }))(personLine(parent, phrases.language())),
        note: this.texts.key(
          parent.lineage === 'adoptive'
            ? 'person.adoptive'
            : parent.lineage === 'step'
              ? 'person.stepParent'
              : 'person.otherRecord'
        ),
      }))
  })
}
