import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { InvitationView } from '@monkiroots/shared'
import { UnfinishedWork } from '../../core/app_update/unfinished_work'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeGate } from '../../core/tree/tree_gate'
import { InvitationLinks } from '../../core/visitor/invitation_links'
import { withdrawingPhrase } from '../../domain/invitation/link_words'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtDialogComponent } from '../../shared/ui/dialog/dialog.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

/** The link that somebody wants to withdraw, with the name the list gives it. */
export interface NamedLink {
  invitation: InvitationView
  name: string
}
type Working = 'idle' | 'working' | 'offline' | 'failed'

/**
 * "¿Retirar este enlace?": asked once, with who loses the tree. A link that could not be
 * withdrawn is still open, and the sheet says so and stays.
 */
@Component({
  selector: 'app-withdraw-sheet',
  imports: [
    RtButtonComponent,
    RtDialogComponent,
    RtNoteComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-dialog
      data-testid="withdraw"
      [heading]="'inviting.withdraw.title' | transloco"
      [lead]="link()?.name"
      [closeLabel]="'more.dismiss' | transloco"
      [closeKeyLabel]="'more.dismissKey' | transloco"
      [open]="link() !== null"
      (openChange)="kept.emit()"
    >
      <rt-stack gap="md">
        <p rtText="body" data-testid="withdraw.text">{{ text() }}</p>
        <div aria-live="polite">
          @if (working() === 'offline' || working() === 'failed') {
            <rt-note
              icon="circle-alert"
              data-testid="withdraw.failed"
              [text]="'inviting.withdraw.' + working() | transloco"
            />
          }
        </div>
        <rt-stack gap="sm">
          <button
            rt-button
            type="button"
            variant="primary"
            data-testid="withdraw.confirm"
            [loading]="working() === 'working'"
            [loadingLabel]="'inviting.withdraw.working' | transloco"
            (click)="withdraw()"
          >
            {{ 'inviting.withdraw.confirm' | transloco }}
          </button>
          <button rt-button type="button" data-testid="withdraw.keep" (click)="kept.emit()">
            {{ 'inviting.withdraw.keep' | transloco }}
          </button>
        </rt-stack>
      </rt-stack>
    </rt-dialog>
  `,
})
export class WithdrawSheet {
  private readonly links = inject(InvitationLinks)
  private readonly gate = inject(TreeGate)
  private readonly work = inject(UnfinishedWork)
  private readonly texts = inject(PhraseTexts)

  readonly slug = input.required<string>()
  /** Whom it asks about; `null` while it is closed. */
  readonly link = input.required<NamedLink | null>()
  /** Closed without withdrawing. */
  readonly kept = output<void>()
  readonly withdrawn = output<void>()

  protected readonly working = linkedSignal<NamedLink | null, Working>({
    source: this.link,
    computation: () => 'idle',
  })
  protected readonly text = computed(() => {
    const link = this.link()
    if (link === null) return ''
    return this.texts.say(withdrawingPhrase(link.invitation, this.texts.language()))
  })

  protected async withdraw(): Promise<void> {
    const link = this.link()
    if (link === null) return
    this.working.set('working')
    const done = this.work.begin()
    const { kind } = await this.links.withdraw(this.slug(), link.invitation.id).finally(done)
    // `gone`: there is no such link of this device any more, which is what was asked for.
    if (kind === 'withdrawn' || kind === 'gone') this.withdrawn.emit()
    else if (this.link() === link) this.working.set(kind === 'offline' ? 'offline' : 'failed')
    if (kind === 'locked') void this.gate.open(this.slug())
  }
}
