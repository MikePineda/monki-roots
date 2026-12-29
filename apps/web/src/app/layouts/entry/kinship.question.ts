import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { kinOf } from '../../domain/entry/suggested_parents'
import type { DescendantSteps, LineStep } from '../../domain/tree/descendant_line'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtOptionGroupComponent } from '../../shared/ui/option/option-group.component'
import { RtOptionComponent } from '../../shared/ui/option/option.component'
import { RtPeopleOptionComponent } from '../../shared/ui/people-option/people-option.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { personFaces } from '../people/person_faces'
import { askedPerson } from './asked_person'
import { EntryVisit } from './entry_visit'
import { QuestionHead } from './question_head'
import { relativeWords } from './relative_words'
import { TreeFailed } from './tree_failed'

/**
 * "What are they to you?": the generations that are possible, by the gender the tree
 * knows. For somebody they know, also "that's me" while that person is alive, and any
 * other relation in words of their own.
 */
@Component({
  selector: 'app-kinship-question',
  imports: [
    QuestionHead,
    RtLoadingStateComponent,
    RtOptionComponent,
    RtOptionGroupComponent,
    RtPeopleOptionComponent,
    RtStackComponent,
    TranslocoPipe,
    TreeFailed,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (asked.person(); as person) {
      @let name = person.name.trim();
      <rt-stack gap="md" data-testid="entry.kinship">
        <app-question-head
          [heading]="
            (name ? 'entry.kinship.title' : 'entry.kinship.titleHidden') | transloco: { name }
          "
        />
        <div
          rt-people-option
          [faces]="[faces.faceOf(person)]"
          [heading]="faces.nameOf(person)"
          [detail]="detail()"
        ></div>
        <rt-option-group>
          @if (isFromPeople && person.living) {
            <button
              rt-option
              type="button"
              data-testid="entry.kinship.me"
              [heading]="'entry.kinship.me' | transloco"
              (click)="me()"
            ></button>
          }
          @for (role of roles(); track role.kin) {
            <button
              rt-option
              type="button"
              [attr.data-testid]="'entry.kinship.' + role.kin"
              [heading]="'entry.kinship.is.' + role.kin | transloco"
              (click)="is(role.steps, role.end)"
            ></button>
          }
          @if (isFromPeople) {
            <button
              rt-option
              type="button"
              data-testid="entry.kinship.other"
              [heading]="'entry.kinship.other' | transloco"
              [detail]="'entry.kinship.otherDetail' | transloco"
              (click)="visit.tell(person.id)"
            ></button>
          } @else {
            <button
              rt-option
              type="button"
              data-testid="entry.kinship.none"
              [heading]="'entry.kinship.none' | transloco"
              (click)="visit.back()"
            ></button>
          }
        </rt-option-group>
      </rt-stack>
    } @else if (asked.sheet.error()) {
      <app-tree-failed />
    } @else {
      <rt-loading-state [label]="'entry.loading' | transloco" />
    }
  `,
})
export class KinshipQuestion {
  protected readonly visit = inject(EntryVisit)
  protected readonly faces = personFaces()
  protected readonly asked = askedPerson()
  private readonly words = relativeWords()
  /** Chosen as somebody they know, and not pressed among the suggestions. */
  protected readonly isFromPeople = this.visit.about()?.from === 'people'

  protected readonly detail = computed(() => this.words.ofPerson(this.asked.person()))

  protected readonly roles = computed(() => {
    const gender = this.asked.person()?.gender ?? 'unknown'
    const ends: LineStep[] =
      gender === 'female' ? ['mother'] : gender === 'male' ? ['father'] : ['mother', 'father']
    return (this.visit.about()?.steps ?? []).flatMap((steps) =>
      ends.map((end) => ({ steps, end, kin: kinOf(steps, end) }))
    )
  })

  protected me(): void {
    const about = this.visit.about()
    if (about) void this.visit.finish({ kind: 'person', personId: about.personId })
  }

  protected is(steps: DescendantSteps, end: LineStep): void {
    this.visit.is(steps, end)
    if (steps === 1) this.visit.climb([end], this.asked.partners().length > 0)
    else void this.visit.go('through')
  }
}
