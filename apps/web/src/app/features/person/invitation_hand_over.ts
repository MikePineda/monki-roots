import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { DeviceSharing } from '../../core/sharing/device_sharing'
import { shareMessage } from '../../domain/sharing/share_message'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

type Notice = 'copied' | 'copyFailed' | 'shareFailed'

/**
 * What every invitation hands to the device: a few words and a link on their last line.
 * The words name nobody and the passphrase is in neither: it travels apart. Nothing is
 * sent to a server.
 */
@Component({
  selector: 'app-invitation-hand-over',
  imports: [RtButtonComponent, RtNoteComponent, RtStackComponent, RtTextDirective, TranslocoPipe],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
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
  `,
})
export class InvitationHandOver {
  private readonly device = inject(DeviceSharing)
  private readonly texts = inject(PhraseTexts)

  /** Where the invitation leads. The sheet that holds this builds it from where the page was loaded. */
  readonly address = input.required<string>()

  protected readonly caption = computed(() => this.texts.key('person.invite.message'))
  /** The link on its last line, never in a field of its own. */
  private readonly message = computed(() => shareMessage(this.caption(), this.address()))
  protected readonly canShare = computed(() => this.device.canShare([], this.message()))
  /**
   * What the last button has to say, of the link it handed over: another link starts
   * with nothing said. A share that was dismissed says nothing.
   */
  protected readonly notice = linkedSignal<unknown, Notice | null>({
    source: this.address,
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
