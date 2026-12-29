import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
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
 * "¿Retirar este enlace?": asked once, with who loses the tree. It stays until the answer
 * comes, since a withdrawal that was sent cannot be taken back, and also when none came or the
 * server failed. Nobody knows then what became of the link, so it says that and offers to try
 * again, which is safe: withdrawing twice is the same as once.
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
      [busy]="working() === 'working'"
      (openChange)="close()"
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
          <button
            rt-button
            type="button"
            data-testid="withdraw.keep"
            [loading]="working() === 'working'"
            (click)="close()"
          >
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
  private readonly destroyed = inject(DestroyRef)

  readonly slug = input.required<string>()
  /** Whom it asks about; `null` while it is closed. */
  readonly link = input.required<NamedLink | null>()
  /** Closed. `isUnsure` when one was sent and nobody knows whether it was withdrawn. */
  readonly kept = output<{ isUnsure: boolean }>()
  readonly withdrawn = output<void>()
  /**
   * The server has no such link for this device, and the link may still be open: whoever
   * hears it reads the list again and says what is true.
   */
  readonly refused = output<NamedLink>()

  protected readonly working = linkedSignal<NamedLink | null, Working>({
    source: this.link,
    // The same link with its count of now is the same question.
    computation: (link, before) =>
      before !== undefined && before.source?.invitation.id === link?.invitation.id
        ? before.value
        : 'idle',
  })
  protected readonly text = computed(() => {
    const link = this.link()
    if (link === null) return ''
    return this.texts.say(withdrawingPhrase(link.invitation, this.texts.language()))
  })

  protected close(): void {
    this.kept.emit({ isUnsure: this.working() !== 'idle' })
  }

  protected async withdraw(): Promise<void> {
    const link = this.link()
    if (link === null) return
    this.working.set('working')
    const done = this.work.begin()
    const { kind } = await this.links.withdraw(this.slug(), link.invitation.id).finally(done)
    // The page was left meanwhile: nobody is there to be told.
    if (this.destroyed.destroyed) return
    if (kind === 'withdrawn') this.withdrawn.emit()
    else if (kind === 'gone') this.refused.emit(link)
    else this.working.set(kind === 'offline' ? 'offline' : 'failed')
    if (kind === 'locked') void this.gate.open(this.slug())
  }
}
