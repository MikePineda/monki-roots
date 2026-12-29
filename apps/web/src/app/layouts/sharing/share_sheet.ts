import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  computed,
  inject,
  input,
  linkedSignal,
  viewChildren,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { CardSharing } from '../../core/sharing/card_sharing'
import { DeviceSharing, type ShareOutcome } from '../../core/sharing/device_sharing'
import { SharePreferences } from '../../core/sharing/share_preferences'
import { pluralKey } from '../../domain/plural_key'
import { cardAlt, cardText, type SaidCard } from '../../domain/sharing/share_card'
import { SHARE_FORMATS } from '../../domain/sharing/share_format'
import { coverAddress, shareMessage } from '../../domain/sharing/share_message'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtDialogComponent } from '../../shared/ui/dialog/dialog.component'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtShareCardComponent } from '../../shared/ui/share-card/share-card.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtSwitchComponent } from '../../shared/ui/switch/switch.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

type Notice = 'copied' | 'copyFailed' | 'shareFailed'

/**
 * The card as it will arrive, and the ways to send it: a sheet on a phone, a dialog on a
 * desktop. Everything happens on the device.
 */
@Component({
  selector: 'app-share-sheet',
  imports: [
    RtButtonComponent,
    RtDialogComponent,
    RtSegmentedControlComponent,
    RtShareCardComponent,
    RtStackComponent,
    RtSwitchComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-dialog
      data-testid="share"
      [heading]="'share.title' | transloco"
      [closeLabel]="'more.dismiss' | transloco"
      [closeKeyLabel]="'more.dismissKey' | transloco"
      [open]="sharing.card() !== null"
      (openChange)="$event || sharing.close()"
    >
      @if (sharing.card()) {
        <rt-stack gap="sm">
          <rt-segmented-control
            testId="share.format"
            [label]="'share.format.label' | transloco"
            [options]="formats()"
            [value]="preferences.format()"
            (valueChange)="preferences.choose($event)"
          />
          @for (card of sharing.cards(); track $index) {
            <rt-share-card
              [hidden]="$index !== position()"
              [attr.data-testid]="$index === position() ? 'share.card' : null"
              [content]="card"
              [format]="preferences.format()"
              [alt]="altOf(card)"
              [loadingLabel]="'share.drawing' | transloco"
              [failedLabel]="'share.drawFailed' | transloco"
            />
          }
          @if (isSet()) {
            <rt-stack direction="row" gap="sm">
              <button
                rt-button
                type="button"
                variant="text"
                data-testid="share.previous"
                [disabled]="position() === 0"
                (click)="turn(-1)"
              >
                {{ 'share.set.previous' | transloco }}
              </button>
              <p rtText="label" role="status" data-testid="share.position">
                {{ 'share.set.position' | transloco: { position: position() + 1, count: count() } }}
              </p>
              <button
                rt-button
                type="button"
                variant="text"
                data-testid="share.next"
                [disabled]="position() === count() - 1"
                (click)="turn(1)"
              >
                {{ 'share.set.next' | transloco }}
              </button>
            </rt-stack>
          }
          <p rtText="label" data-testid="share.voice">{{ 'share.voice' | transloco }}</p>
          @if (isSet() && canShareAll()) {
            <button
              rt-button
              type="button"
              variant="primary"
              data-testid="share.sendAll"
              [disabled]="allFiles() === null"
              (click)="sendAll()"
            >
              {{ sendAllLabel() }}
            </button>
          } @else if (canShare()) {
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
          <rt-stack gap="none">
            <h3 rtText="caption">{{ 'share.messageLabel' | transloco }}</h3>
            <p rtText="body" data-testid="share.message">{{ caption() }}</p>
            @if (address(); as address) {
              <p rtText="label" data-testid="share.address">{{ address }}</p>
            }
            <rt-switch
              testId="share.link"
              [label]="'share.addLink' | transloco"
              [checked]="preferences.withLink()"
              (checkedChange)="preferences.addLink($event)"
            />
            @if (canShareText()) {
              <rt-switch
                testId="share.text"
                [label]="'share.sendText' | transloco"
                [checked]="preferences.withText()"
                (checkedChange)="preferences.sendText($event)"
              />
            } @else if (canShare()) {
              <p rtText="label" data-testid="share.textStays">
                {{ 'share.textStays' | transloco }}
              </p>
            }
          </rt-stack>
          <button
            rt-button
            type="button"
            variant="quiet"
            data-testid="share.copyMessage"
            (click)="copy(message())"
          >
            {{ 'share.copyMessage' | transloco }}
          </button>
          <button
            rt-button
            type="button"
            variant="text"
            data-testid="share.copy"
            (click)="copyCard()"
          >
            {{ 'share.copy' | transloco }}
          </button>
          <p rtText="label" role="status" data-testid="share.notice">
            @if (notice(); as notice) {
              {{ 'share.' + notice | transloco }}
            }
          </p>
        </rt-stack>
      }
    </rt-dialog>
  `,
})
export class ShareSheet {
  protected readonly sharing = inject(CardSharing)
  protected readonly preferences = inject(SharePreferences)
  private readonly device = inject(DeviceSharing)
  private readonly texts = inject(PhraseTexts)
  private readonly document = inject(DOCUMENT)

  /** Of the tree, for the address of its cover. */
  readonly slug = input.required<string>()

  private readonly drawings = viewChildren(RtShareCardComponent)

  protected readonly count = computed(() => this.sharing.cards().length)
  protected readonly isSet = computed(() => this.count() > 1)
  /** Which card of a set is on show. */
  protected readonly position = linkedSignal<unknown, number>({
    source: this.sharing.cards,
    computation: () => 0,
  })
  protected readonly formats = computed(() =>
    SHARE_FORMATS.map((value) => ({ value, label: this.texts.key(`share.format.${value}`) }))
  )

  protected readonly caption = computed(() => this.texts.key('share.message'))
  protected readonly address = computed(() =>
    this.preferences.withLink() ? coverAddress(this.document.location.origin, this.slug()) : null
  )
  /** The address is only ever here: the image has none. */
  protected readonly message = computed(() => shareMessage(this.caption(), this.address()))

  /** Ready before anybody presses: a browser shares only right after the press. */
  private readonly files = computed(() =>
    this.drawings().map((drawing) => {
      const image = drawing.image()
      return image && new File([image], this.texts.key('share.fileName'), { type: image.type })
    })
  )
  protected readonly file = computed(() => this.files().at(this.position()) ?? null)
  /**
   * `null` until every card is drawn or is known to have no image: one that fails does not
   * keep the others here. Each has a name of its own.
   */
  protected readonly allFiles = computed(() => {
    const files = this.files().filter((file) => file !== null)
    const failed = this.drawings().filter((drawing) => drawing.hasFailed())
    if (files.length === 0 || files.length + failed.length < this.count()) return null
    return files.map((file, at) => new File([file], numbered(file.name, at + 1), file))
  })
  /** How many go, when they are not all of them. */
  protected readonly sendAllLabel = computed(() => {
    const ready = this.allFiles()?.length ?? this.count()
    if (ready === this.count()) return this.texts.key('share.set.send', { count: String(ready) })
    return this.texts.key(pluralKey('share.set.sendReady', ready, this.texts.language()), {
      count: String(ready),
    })
  })
  /** Asked with empty images, so that no button moves once the card is drawn. */
  private readonly blanks = computed(() =>
    this.sharing
      .cards()
      .map(() => new File([], this.texts.key('share.fileName'), { type: 'image/png' }))
  )
  protected readonly canShare = computed(() => this.device.canShare(this.blanks().slice(0, 1)))
  protected readonly canShareAll = computed(() => this.device.canShare(this.blanks()))
  protected readonly canShareText = computed(() =>
    this.device.canShare(this.blanks().slice(0, 1), this.message())
  )
  /** What the last button has to say. A share that was dismissed says nothing. */
  protected readonly notice = linkedSignal<unknown, Notice | null>({
    source: this.sharing.cards,
    computation: () => null,
  })

  constructor() {
    // A tree that closes takes its card with it, and the address of every image.
    inject(DestroyRef).onDestroy(() => {
      this.sharing.close()
      this.device.forgetSaved()
    })
  }

  protected altOf(card: SaidCard): string {
    return cardAlt(card)
  }

  protected turn(by: number): void {
    this.position.update((position) => Math.min(this.count() - 1, Math.max(0, position + by)))
    this.notice.set(null)
  }

  /** In a set, the next card takes the place of the one that was sent. */
  protected async send(): Promise<void> {
    const file = this.file()
    if (file === null) return
    const outcome = await this.hand([file])
    if (outcome === 'shared' && this.file() === file) this.turn(1)
  }

  protected async sendAll(): Promise<void> {
    const files = this.allFiles()
    if (files !== null) await this.hand(files)
  }

  protected save(): void {
    const file = this.file()
    if (file !== null) this.device.save(file)
  }

  protected async copyCard(): Promise<void> {
    const card = this.sharing.cards().at(this.position())
    if (card !== undefined) await this.copy(cardText(card))
  }

  protected async copy(text: string): Promise<void> {
    const cards = this.sharing.cards()
    const isCopied = await this.device.copy(text)
    if (this.sharing.cards() === cards) this.notice.set(isCopied ? 'copied' : 'copyFailed')
  }

  /** With the text where the device takes both; the image alone otherwise. */
  private async hand(files: readonly File[]): Promise<ShareOutcome> {
    const cards = this.sharing.cards()
    this.notice.set(null)
    const text = this.preferences.withText() ? this.message() : null
    const isTaken = text !== null && this.device.canShare(files, text)
    const outcome = await this.device.share(files, isTaken ? text : null)
    if (outcome === 'failed' && this.sharing.cards() === cards) this.notice.set('shareFailed')
    return outcome
  }
}

/** "dato-familiar-2.png": files of one name would replace each other. */
function numbered(name: string, number: number): string {
  return name.replace(/(?=\.\w+$)/, `-${number}`)
}
