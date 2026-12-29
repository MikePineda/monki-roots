import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { CardSharing } from '../../core/sharing/card_sharing'
import { TreeStore } from '../../core/tree/tree.store'
import { WorldMapClient } from '../../core/world/world_map.client'
import { bornInAll } from '../../domain/origins/origin_counts'
import { countryCountPhrase, originsHeadline } from '../../domain/origins/origins_headline'
import type { WorldMap } from '../../domain/origins/world_map'
import { fanShareCard } from '../../domain/sharing/fan_share_card'
import { lineShareCard } from '../../domain/sharing/line_share_card'
import { numbersShareCard } from '../../domain/sharing/numbers_share_card'
import { originsShareCard } from '../../domain/sharing/origins_share_card'
import { sayCard, type ShareCard } from '../../domain/sharing/share_card'
import { surnamesShareCard } from '../../domain/sharing/surnames_share_card'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtListComponent } from '../../shared/ui/list/list.component'

/** The eight surnames of the great-grandparents. */
const SURNAMES_LEVEL = 3

/**
 * "My tree in 5 cards": the numbers, the longest line, the fan, the map and the surnames. A
 * row of "Más opciones", which goes away when it is pressed: the page takes the focus.
 */
@Component({
  selector: 'app-card-set-button',
  imports: [RtCardComponent, RtListComponent, RtListRowComponent, TranslocoPipe],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (cards().length > 1) {
      <rt-card padding="rows">
        <ul rt-list>
          <li>
            <button
              rt-list-row
              type="button"
              kind="setting"
              icon="share-2"
              aria-haspopup="dialog"
              data-testid="cover.shareSet"
              [heading]="'share.set.action' | transloco: { count: cards().length }"
              [disabled]="isOpening()"
              (click)="share()"
            ></button>
          </li>
        </ul>
      </rt-card>
    }
  `,
})
export class CardSetButton {
  private readonly store = inject(TreeStore)
  private readonly sharing = inject(CardSharing)
  private readonly client = inject(WorldMapClient)
  private readonly texts = inject(PhraseTexts)

  readonly pressed = output<void>()

  private readonly numbers = this.store.cardNumbers()
  private readonly reach = this.store.grandparentReach()
  private readonly longest = computed(() => {
    const reached = this.reach.hasValue() ? this.reach.value() : []
    const most = Math.max(0, ...reached.map(({ generations }) => generations))
    const branch = reached.find(({ generations }) => generations === most)?.branch
    return branch && ({ branch, ranking: 'total' } as const)
  })
  private readonly line = this.store.cardLine(this.longest)
  private readonly fan = this.store.cardFan()
  private readonly origins = this.store.cardOrigins()
  private readonly surnames = this.store.cardSurnames(() => SURNAMES_LEVEL)

  /** Only the map waits for a file: it is downloaded when somebody asks for the set. */
  private readonly world = signal<WorldMap | null>(null)
  protected readonly isOpening = signal(false)

  /** None until the last answer is here, so that the number on the button never changes. */
  protected readonly cards = computed<ShareCard[]>(() => {
    const answers = [this.numbers, this.reach, this.line, this.fan, this.origins, this.surnames]
    if (answers.some((answer) => answer.isLoading())) return []
    const language = this.texts.language()
    const numbers = this.numbers.hasValue() ? this.numbers.value() : null
    const [line, longest] = [this.line.hasValue() ? this.line.value() : null, this.longest()]
    const fan = this.fan.hasValue() ? this.fan.value() : null
    const surnames = this.surnames.hasValue() ? this.surnames.value() : null
    return [
      numbers && numbersShareCard(numbers, language),
      line && longest ? lineShareCard(line, longest, language) : null,
      fan && fanShareCard(fan, language),
      this.map(),
      surnames && surnamesShareCard(surnames, language),
    ].filter((card) => card !== null && card !== undefined)
  })

  private map(): ShareCard | null {
    const all = this.origins.hasValue() ? this.origins.value() : []
    const whole = all.find(({ century }) => century === null)
    if (whole === undefined || bornInAll(whole.countries) === 0) return null
    const [language, world] = [this.texts.language(), this.world()]
    return originsShareCard({
      countries: countryCountPhrase(whole.countries, language),
      sentence: originsHeadline('card.map', whole, language),
      ...(world && { map: { world, origins: whole.countries } }),
    })
  }

  protected async share(): Promise<void> {
    this.pressed.emit()
    const slug = this.store.slug()
    this.isOpening.set(true)
    // Without the file the card of the map says the same in words.
    this.world.set(await this.client.load().catch(() => null))
    this.isOpening.set(false)
    if (this.store.slug() !== slug) return
    this.sharing.open(...this.cards().map((card) => sayCard(card, (text) => this.texts.say(text))))
  }
}
