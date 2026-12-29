import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeGate } from '../../core/tree/tree_gate'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { QuestionHead } from './question_head'

/**
 * There is no way in from here: the link opens nothing any more, for a reason that nobody
 * gives, or the page has no link. One thing to do, and nothing to press or to fill in.
 */
@Component({
  selector: 'app-link-trouble',
  imports: [QuestionHead, RtNoteComponent, RtStackComponent, RtTextDirective, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="md" [attr.data-testid]="'entry.' + kind()">
      <rt-stack shown="phone" gap="none">
        <p rtText="label">{{ gate.treeName() }}</p>
      </rt-stack>
      <app-question-head
        [heading]="'entry.' + kind() + '.title' | transloco"
        [lead]="'entry.' + kind() + '.text' | transloco"
      />
      <rt-note icon="message-circle" [text]="'entry.' + kind() + '.ask' | transloco" />
    </rt-stack>
  `,
})
export class LinkTrouble {
  protected readonly gate = inject(TreeGate)
  readonly kind = input.required<'closed' | 'again'>()
}
