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
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { surnameShareCard } from '../../domain/sharing/surname_share_card'
import { SURNAME_PAGE } from '../../domain/surnames/surname_page_size'
import { ShareButton } from '../../layouts/sharing/share_button'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtPanelComponent } from '../../shared/ui/panel/panel.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { SurnameCarriersPart } from './surname_carriers_part'
import { SurnameTexts } from './surname_texts'

/** A name can be written in dozens of ways, and the first ones tell the story. */
const SPELLINGS_SHOWN = 10

/** The open surname: how it was written and who carries it, the closest first. */
@Component({
  selector: 'app-surname-carriers-panel',
  imports: [
    RtButtonComponent,
    RtPanelComponent,
    RtStackComponent,
    RtTextDirective,
    ShareButton,
    SurnameCarriersPart,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (shown()) {
      <rt-panel data-testid="surnames.panel" [level]="2" [heading]="title()">
        @if (closes()) {
          <button
            rt-button
            rtPanelAction
            type="button"
            variant="text"
            data-testid="surnames.close"
            (click)="dismiss.emit()"
          >
            {{ 'surnames.carriers.close' | transloco }}
          </button>
        }
        <rt-stack gap="sm">
          <p rtText="body" aria-live="polite" data-testid="surnames.carrierCount">{{ count() }}</p>
          @if (shareable(); as card) {
            <rt-stack direction="row">
              <app-share-button data-testid="surnames.shareOne" [card]="card" />
            </rt-stack>
          }
          <p rtText="label" data-testid="surnames.spellings">{{ spellings() }}</p>
          <rt-stack gap="none">
            @for (part of parts(); track part.page) {
              <app-surname-carriers-part
                [key]="key()"
                [page]="part.page"
                [label]="part.label"
                [takesFocus]="part.page === asked()"
              />
            }
          </rt-stack>
          @if (parts().length < pagesInAll()) {
            <rt-stack direction="row">
              <button rt-button type="button" data-testid="surnames.morePeople" (click)="more()">
                {{ 'lineEnds.more' | transloco }}
              </button>
            </rt-stack>
          }
        </rt-stack>
      </rt-panel>
    }
  `,
})
export class SurnameCarriersPanel {
  private readonly texts = inject(SurnameTexts)

  readonly key = input.required<string>()
  /** How many pages are open; an address can ask for more than there are. */
  readonly pages = input.required<number>()
  readonly pagesChange = output<number>()
  readonly dismiss = output<void>()
  /** Under its row; beside the list there is always one. */
  readonly closes = input(true)

  private readonly store = inject(TreeStore)
  private readonly tellable = this.store.cardSurname(() => this.key())
  /** Nothing for a surname that only the living carry. */
  protected readonly shareable = computed(() => {
    const surname = this.tellable.hasValue() ? this.tellable.value() : null
    return surname && surnameShareCard(surname, this.texts.phrases.language())
  })

  private readonly answer = this.store.surnameCarriers(() => ({ key: this.key(), page: 0 }))
  protected readonly shown = lastValue(this.answer)
  /** The page the button just opened; none on arrival. */
  protected readonly asked = linkedSignal<string, number | null>({
    source: this.key,
    computation: () => null,
  })

  protected readonly title = computed(() =>
    this.texts.key('surnames.carriers.title', { surname: this.shown()?.surname ?? '' })
  )
  private readonly total = computed(() => this.shown()?.total ?? 0)
  protected readonly count = computed(() =>
    this.texts.counted('surnames.carriers.count', this.total())
  )
  protected readonly spellings = computed(() => {
    const all = this.shown()?.spellings ?? []
    const list = all.slice(0, SPELLINGS_SHOWN).join(', ')
    return all.length > SPELLINGS_SHOWN
      ? this.texts.key('surnames.carriers.spellingsMore', {
          count: this.texts.number(all.length),
          list,
        })
      : this.texts.counted('surnames.carriers.spellings', all.length, { list })
  })
  protected readonly pagesInAll = computed(() => Math.ceil(this.total() / SURNAME_PAGE))
  protected readonly parts = computed(() =>
    Array.from({ length: Math.min(this.pages(), this.pagesInAll()) }, (_, page) => ({
      page,
      label: this.texts.key('surnames.carriers.part', {
        from: this.texts.number(page * SURNAME_PAGE + 1),
        to: this.texts.number(Math.min((page + 1) * SURNAME_PAGE, this.total())),
      }),
    }))
  )

  protected more(): void {
    const next = this.parts().length
    this.asked.set(next)
    this.pagesChange.emit(next + 1)
  }
}
