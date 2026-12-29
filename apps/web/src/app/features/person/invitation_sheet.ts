import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  computed,
  inject,
  input,
  linkedSignal,
  model,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { DeviceSharing } from '../../core/sharing/device_sharing'
import { TreeStore } from '../../core/tree/tree.store'
import { invitationAddress } from '../../domain/invitation/invitation_address'
import { shareMessage } from '../../domain/sharing/share_message'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtSheetComponent } from '../../shared/ui/sheet/sheet.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

type Notice = 'copied' | 'copyFailed' | 'shareFailed'

/**
 * An invitation for one person: a link that takes whoever opens it for them, and a few
 * words, handed to the device. The words name nobody and the passphrase is in neither:
 * it travels apart. Nothing is sent to a server.
 */
@Component({
  selector: 'app-invitation-sheet',
  imports: [
    RtButtonComponent,
    RtNoteComponent,
    RtSheetComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-sheet
      data-testid="invite"
      [heading]="'person.invite.title' | transloco"
      [closeLabel]="'more.dismiss' | transloco"
      [(open)]="open"
    >
      @if (open()) {
        <rt-stack gap="sm">
          <rt-stack gap="none">
            <h3 rtText="caption">{{ 'person.invite.messageLabel' | transloco }}</h3>
            <p rtText="body" data-testid="invite.message">{{ caption() }}</p>
            <p rtText="label" data-testid="invite.address">{{ address() }}</p>
          </rt-stack>
          <rt-note
            icon="lock"
            data-testid="invite.passphrase"
            [text]="'person.invite.passphrase' | transloco"
          />
          @if (canShare()) {
            <button
              rt-button
              type="button"
              variant="primary"
              data-testid="invite.send"
              (click)="send()"
            >
              {{ 'share.action' | transloco }}
            </button>
          }
          <button
            rt-button
            type="button"
            data-testid="invite.copy"
            [variant]="canShare() ? 'quiet' : 'primary'"
            (click)="copy()"
          >
            {{ 'person.invite.copy' | transloco }}
          </button>
          <p rtText="label" role="status" data-testid="invite.notice">
            @if (notice(); as notice) {
              {{ 'person.invite.' + notice | transloco }}
            }
          </p>
        </rt-stack>
      }
    </rt-sheet>
  `,
})
export class InvitationSheet {
  private readonly store = inject(TreeStore)
  private readonly device = inject(DeviceSharing)
  private readonly texts = inject(PhraseTexts)
  private readonly document = inject(DOCUMENT)

  /** Whom the link takes its reader for. */
  readonly personId = input.required<string>()
  readonly open = model(false)

  protected readonly caption = computed(() => this.texts.key('person.invite.message'))
  /** From where this page was loaded: no address of the app is written anywhere else. */
  protected readonly address = computed(() =>
    invitationAddress(this.document.location.origin, this.store.slug() ?? '', this.personId())
  )
  /** The link on its last line, never in a field of its own. */
  private readonly message = computed(() => shareMessage(this.caption(), this.address()))
  protected readonly canShare = computed(() => this.device.canShare([], this.message()))
  /** What the last button has to say. A share that was dismissed says nothing. */
  protected readonly notice = linkedSignal<unknown, Notice | null>({
    source: this.open,
    computation: () => null,
  })

  protected async send(): Promise<void> {
    this.notice.set(null)
    const outcome = await this.device.share([], this.message())
    if (outcome === 'failed') this.notice.set('shareFailed')
  }

  protected async copy(): Promise<void> {
    const isCopied = await this.device.copy(this.message())
    this.notice.set(isCopied ? 'copied' : 'copyFailed')
  }
}
