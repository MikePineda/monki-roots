import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { otherKinOf } from '../../domain/entry/suggested_parents'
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

/** "And who is your mother?": whoever the tree has beside their father, or somebody else. */
@Component({
  selector: 'app-partner-question',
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
    @if (asked.person()) {
      <rt-stack gap="md" data-testid="entry.partner">
        <app-question-head [heading]="title()" />
        <rt-option-group>
          @for (partner of asked.partners(); track partner.id) {
            <button
              rt-people-option
              type="button"
              data-testid="entry.partner.one"
              [faces]="[faces.faceOf(partner)]"
              [heading]="faces.nameOf(partner)"
              (click)="visit.descend(partner.id)"
            ></button>
          }
          <button
            rt-option
            type="button"
            icon="circle-help"
            data-testid="entry.partner.other"
            [heading]="'entry.partner.other' | transloco"
            (click)="visit.descend(null)"
          ></button>
        </rt-option-group>
      </rt-stack>
    } @else if (asked.sheet.error()) {
      <app-tree-failed />
    } @else {
      <rt-loading-state [label]="'entry.loading' | transloco" />
    }
  `,
})
export class PartnerQuestion {
  protected readonly visit = inject(EntryVisit)
  protected readonly faces = personFaces()
  protected readonly asked = askedPerson()
  private readonly texts = inject(PhraseTexts)

  protected readonly title = computed(() => {
    const line = this.visit.line()
    if (line === null) return ''
    const kin = this.texts.key(`entry.kinship.your.${otherKinOf(line)}`)
    return this.texts.key('entry.partner.title', { kin })
  })
}
