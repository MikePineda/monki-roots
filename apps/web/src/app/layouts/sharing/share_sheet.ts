import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  linkedSignal,
  viewChild,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { CardSharing } from '../../core/sharing/card_sharing'
import { DeviceSharing } from '../../core/sharing/device_sharing'
import { cardAlt, cardText } from '../../domain/sharing/share_card'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtShareCardComponent } from '../../shared/ui/share-card/share-card.component'
import { RtSheetComponent } from '../../shared/ui/sheet/sheet.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

type Notice = 'copied' | 'copyFailed' | 'shareFailed'

/** The card as it will arrive, and the ways to send it. Everything happens on the device. */
@Component({
  selector: 'app-share-sheet',
  imports: [
    RtButtonComponent,
    RtShareCardComponent,
    RtSheetComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-sheet
      data-testid="share"
      [heading]="'share.title' | transloco"
      [closeLabel]="'more.dismiss' | transloco"
      [open]="sharing.card() !== null"
      (openChange)="$event || sharing.close()"
    >
      @if (sharing.card(); as card) {
        <rt-stack gap="sm">
          <rt-share-card
            data-testid="share.card"
            [content]="card"
            [alt]="alt()"
            [loadingLabel]="'share.drawing' | transloco"
            [failedLabel]="'share.drawFailed' | transloco"
          />
          <p rtText="label" data-testid="share.voice">{{ 'share.voice' | transloco }}</p>
          @if (canShare()) {
            <button
              rt-button
              type="button"
              variant="primary"
              data-testid="share.send"
              [disabled]="file() === null"
              (click)="send()"
            >
              {{ 'share.action' | transloco }}
            </button>
          }
          <button
            rt-button
            type="button"
            data-testid="share.save"
            [variant]="canShare() ? 'quiet' : 'primary'"
            [disabled]="file() === null"
            (click)="save()"
          >
            {{ 'share.save' | transloco }}
          </button>
          <button rt-button type="button" variant="text" data-testid="share.copy" (click)="copy()">
            {{ 'share.copy' | transloco }}
          </button>
          <p rtText="label" role="status" data-testid="share.notice">
            @if (notice(); as notice) {
              {{ 'share.' + notice | transloco }}
            }
          </p>
        </rt-stack>
      }
    </rt-sheet>
  `,
})
export class ShareSheet {
  protected readonly sharing = inject(CardSharing)
  private readonly device = inject(DeviceSharing)
  private readonly texts = inject(PhraseTexts)

  private readonly drawing = viewChild(RtShareCardComponent)

  protected readonly alt = computed(() => {
    const card = this.sharing.card()
    return card === null ? '' : cardAlt(card)
  })
  /** Ready before anybody presses: a browser shares only right after the press. */
  protected readonly file = computed(() => {
    const image = this.drawing()?.image() ?? null
    return image && new File([image], this.texts.key('share.fileName'), { type: image.type })
  })
  /** Asked with an empty image, so that no button moves once the card is drawn. */
  protected readonly canShare = computed(() =>
    this.device.canShare(new File([], this.texts.key('share.fileName'), { type: 'image/png' }))
  )
  /** What the last button has to say. A share that was dismissed says nothing. */
  protected readonly notice = linkedSignal<unknown, Notice | null>({
    source: this.sharing.card,
    computation: () => null,
  })

  constructor() {
    // A tree that closes takes its card with it.
    inject(DestroyRef).onDestroy(() => this.sharing.close())
  }

  protected async send(): Promise<void> {
    const file = this.file()
    if (file === null) return
    this.notice.set(null)
    const outcome = await this.device.share(file)
    if (outcome === 'failed' && this.file() === file) this.notice.set('shareFailed')
  }

  protected save(): void {
    const file = this.file()
    if (file !== null) this.device.save(file)
  }

  protected async copy(): Promise<void> {
    const card = this.sharing.card()
    if (card === null) return
    const isCopied = await this.device.copy(cardText(card))
    if (this.sharing.card() === card) this.notice.set(isCopied ? 'copied' : 'copyFailed')
  }
}
