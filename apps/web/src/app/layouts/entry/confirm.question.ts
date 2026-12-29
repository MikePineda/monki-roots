import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtPeopleOptionComponent } from '../../shared/ui/people-option/people-option.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { personFaces } from '../people/person_faces'
import { EntryVisit } from './entry_visit'
import { QuestionHead } from './question_head'

/** The whole answer of one press, shown before it counts: yes, or back to the suggestions. */
@Component({
  selector: 'app-confirm-question',
  imports: [
    QuestionHead,
    RtButtonComponent,
    RtPeopleOptionComponent,
    RtStackComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="lg" data-testid="entry.confirm">
      <app-question-head [heading]="words().title | transloco" />
      <rt-stack gap="sm">
        @for (person of people(); track person.id) {
          <div
            rt-people-option
            size="side"
            data-testid="entry.confirm.person"
            [faces]="[faces.faceOf(person)]"
            [heading]="faces.nameOf(person)"
            [detail]="detail()"
          ></div>
        }
      </rt-stack>
      <rt-stack gap="sm">
        <button
          rt-button
          type="button"
          variant="primary"
          data-testid="entry.confirm.yes"
          (click)="yes()"
        >
          {{ words().yes | transloco }}
        </button>
        <button rt-button type="button" data-testid="entry.confirm.no" (click)="no()">
          {{ words().no | transloco }}
        </button>
      </rt-stack>
    </rt-stack>
  `,
})
export class ConfirmQuestion {
  private readonly visit = inject(EntryVisit)
  protected readonly faces = personFaces()

  /** Kept while the question is drawn: saying "no" forgets it on the way back. */
  private readonly pending = this.visit.pending()

  protected readonly people = computed(() =>
    this.pending === null
      ? []
      : this.pending.kind === 'person'
        ? [this.pending.person]
        : this.pending.people
  )
  protected readonly detail = computed(() =>
    this.pending?.kind === 'person' ? this.pending.detail : null
  )
  protected readonly words = computed(() => {
    if (this.pending?.kind !== 'parents') {
      return {
        ...{ title: 'entry.confirm.you', yes: 'entry.confirm.yesYou', no: 'entry.confirm.noYou' },
      }
    }
    const { viewer, people } = this.pending
    const no = 'entry.confirm.no'
    if (people.length > 1) {
      return { title: 'entry.confirm.parents', yes: 'entry.confirm.yesParents', no }
    }
    return viewer.line.at(-1) === 'mother'
      ? { title: 'entry.confirm.mother', yes: 'entry.confirm.yesMother', no }
      : { title: 'entry.confirm.father', yes: 'entry.confirm.yesFather', no }
  })

  protected yes(): void {
    const pending = this.pending
    if (pending === null) return
    void this.visit.finish(
      pending.kind === 'person'
        ? { kind: 'person', personId: pending.person.id }
        : { kind: 'descendant', viewer: pending.viewer }
    )
  }

  /** They are nobody that was pressed: the suggestions come back as if it never was. */
  protected no(): void {
    void this.visit.refuse()
  }
}
