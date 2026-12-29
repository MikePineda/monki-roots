import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core'
import { Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeGate } from '../../core/tree/tree_gate'
import { TreeStore } from '../../core/tree/tree.store'
import { treePath } from '../../domain/address/tree_path'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { QuestionHead } from './question_head'

/**
 * There is no way in from here: the link opens nothing any more, for a reason that nobody
 * gives, or the page has no link. One thing to do, and nothing to fill in. Without a link
 * there is a quiet way to the door for whoever keeps the tree, who may have closed it on a
 * device that once came in by a link.
 */
@Component({
  selector: 'app-link-trouble',
  imports: [
    QuestionHead,
    RtButtonComponent,
    RtNoteComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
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
      @if (kind() === 'again') {
        <rt-stack direction="row">
          <button
            rt-button
            type="button"
            variant="text"
            data-testid="entry.keeper"
            (click)="toTheDoor()"
          >
            {{ 'entry.again.keeper' | transloco }}
          </button>
        </rt-stack>
      }
    </rt-stack>
  `,
})
export class LinkTrouble {
  protected readonly gate = inject(TreeGate)
  private readonly store = inject(TreeStore)
  private readonly router = inject(Router)
  readonly kind = input.required<'closed' | 'again'>()

  protected toTheDoor(): void {
    this.gate.showDoor(true)
    void this.router.navigateByUrl(treePath(this.store.slug() ?? ''))
  }
}
