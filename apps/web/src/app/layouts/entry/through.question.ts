import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { kinOf } from '../../domain/entry/suggested_parents'
import { lineAnswerKey } from '../../domain/invitation/descendant_words'
import { lineCode, linesTo } from '../../domain/tree/descendant_line'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtOptionGroupComponent } from '../../shared/ui/option/option-group.component'
import { RtOptionComponent } from '../../shared/ui/option/option.component'
import { RtPeopleOptionComponent } from '../../shared/ui/people-option/people-option.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { personFaces } from '../people/person_faces'
import { askedPerson } from './asked_person'
import { EntryVisit } from './entry_visit'
import { QuestionHead } from './question_head'
import { TreeFailed } from './tree_failed'

/** Through whom a grandparent is theirs: each answer says the whole way, so none is guessed. */
@Component({
  selector: 'app-through-question',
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
      <rt-stack gap="md" data-testid="entry.through">
        <app-question-head [heading]="title()" />
        <div
          rt-people-option
          [faces]="[faces.faceOf(person)]"
          [heading]="faces.nameOf(person)"
        ></div>
        <rt-option-group>
          @for (answer of answers(); track answer.code) {
            <button
              rt-option
              type="button"
              [attr.data-testid]="'entry.through.' + answer.code"
              [heading]="answer.key | transloco"
              (click)="visit.climb(answer.line, asked.partners().length > 0)"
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
export class ThroughQuestion {
  protected readonly visit = inject(EntryVisit)
  protected readonly faces = personFaces()
  protected readonly asked = askedPerson()
  private readonly texts = inject(PhraseTexts)

  protected readonly title = computed(() => {
    const role = this.visit.role()
    if (role === null) return ''
    const kin = this.texts.key(`entry.kinship.your.${kinOf(role.steps, role.end)}`)
    return this.texts.key('entry.through.title', { kin })
  })
  protected readonly answers = computed(() => {
    const role = this.visit.role()
    if (role === null) return []
    return linesTo(role.end === 'mother' ? 'female' : 'male', role.steps).map((line) => ({
      ...{ line, code: lineCode(line), key: lineAnswerKey(line) },
    }))
  })
}
