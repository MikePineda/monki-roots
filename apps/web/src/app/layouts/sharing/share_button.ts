import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { CardSharing } from '../../core/sharing/card_sharing'
import { sayCard, type ShareCard } from '../../domain/sharing/share_card'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'

/** "Compartir", on anything that can describe itself as a card. Without a card there is no button. */
@Component({
  selector: 'app-share-button',
  imports: [RtButtonComponent, RtIconComponent, TranslocoPipe],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (card()) {
      <button
        rt-button
        #button
        type="button"
        variant="text"
        aria-haspopup="dialog"
        data-testid="share.open"
        [attr.aria-label]="'share.about' | transloco: { what: what() }"
        (click)="share()"
      >
        <rt-icon name="share-2" />
        {{ 'share.action' | transloco }}
      </button>
    }
  `,
})
export class ShareButton {
  private readonly sharing = inject(CardSharing)
  private readonly texts = inject(PhraseTexts)
  private readonly button = viewChild('button', { read: ElementRef<HTMLElement> })

  /** `null` for what may not leave the app. */
  readonly card = input.required<ShareCard | null>()

  protected readonly what = computed(() => {
    const card = this.card()
    return card === null ? '' : this.texts.say(card.headline)
  })

  protected share(): void {
    const card = this.card()
    if (card === null) return
    // Safari does not focus a button that is pressed, and the sheet gives the focus back.
    this.button()?.nativeElement.focus()
    this.sharing.open(sayCard(card, (text) => this.texts.say(text)))
  }
}
