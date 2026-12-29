import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { lastValue } from '../../core/last_value'
import { entryTextState } from '../../core/navigation/entry_text'
import { TreeStore } from '../../core/tree/tree.store'
import type { SurnameOrder } from '../../core/tree/tree_view_models'
import { COMMON_SURNAMES_PATH, treePath } from '../../domain/address/tree_path'
import { surnameShareCard } from '../../domain/sharing/surname_share_card'
import { surnamesEntryText } from '../../domain/surnames/surnames_entry'
import { ShareButton } from '../../layouts/sharing/share_button'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtRelationPillComponent } from '../../shared/ui/relation-pill/relation-pill.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtStatRowComponent } from '../../shared/ui/stat-row/stat-row.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { SurnameCarriersPart } from './surname_carriers_part'
import { SurnameTexts } from './surname_texts'

/** The nearest ones tell where it comes from; the rest have a page. */
const NEAREST = 5

/** The surname chosen among one's own, beside the list: its places, who it comes from, who carries it. */
@Component({
  selector: 'app-surname-side',
  imports: [
    RouterLink,
    RtButtonComponent,
    RtCardComponent,
    RtListComponent,
    RtRelationPillComponent,
    RtStackComponent,
    RtStatRowComponent,
    RtTextDirective,
    ShareButton,
    SurnameCarriersPart,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (shown(); as shown) {
      <rt-card data-testid="surnames.side">
        <rt-stack gap="sm">
          <rt-stack gap="none">
            <p rtText="label" rtTextTone="secondary">{{ positions() }}</p>
            <h2 rtText="title" aria-live="polite">{{ shown.surname }}</h2>
          </rt-stack>
          @if (times(); as times) {
            <rt-relation-pill [text]="times" />
          }
          <p rtText="body" rtTextTone="secondary">{{ through() }}</p>
          <ul rt-list>
            @for (fact of facts(); track fact.label) {
              <li rt-stat-row [label]="fact.label" [value]="fact.value"></li>
            }
          </ul>
          <h3 rtText="label" rtTextTone="secondary">{{ 'surnames.side.givers' | transloco }}</h3>
          <app-surname-carriers-part
            [key]="key()"
            [page]="0"
            [limit]="nearest"
            [label]="'surnames.side.givers' | transloco"
          />
          <rt-stack direction="row">
            <a
              rt-button
              variant="primary"
              data-testid="surnames.everybody"
              [routerLink]="commonPath()"
              [state]="entry()"
              >{{ everybody() }}</a
            >
            @if (shareable(); as card) {
              <app-share-button data-testid="surnames.shareOne" [card]="card" />
            }
          </rt-stack>
        </rt-stack>
      </rt-card>
    }
  `,
})
export class SurnameSide {
  private readonly store = inject(TreeStore)
  private readonly texts = inject(SurnameTexts)

  readonly key = input.required<string>()
  readonly order = input.required<SurnameOrder>()

  protected readonly nearest = NEAREST
  private readonly answer = this.store.surnameCarriers(() => ({ key: this.key(), page: 0 }))
  protected readonly shown = lastValue(this.answer)
  private readonly tellable = this.store.cardSurname(() => this.key())
  /** Nothing for a surname that only the living carry. */
  protected readonly shareable = computed(() => {
    const surname = this.tellable.hasValue() ? this.tellable.value() : null
    return surname && surnameShareCard(surname, this.texts.phrases.language())
  })

  private readonly own = computed(() =>
    this.order().surnames.flatMap((entry, at) =>
      entry.key === this.key() ? [{ entry, number: this.texts.number(at + 1) }] : []
    )
  )
  protected readonly positions = computed(() =>
    this.texts.key('surnames.side.positions', {
      list: this.listed(this.own().map(({ number }) => number)),
    })
  )
  protected readonly times = computed(() => {
    const count = this.own().length
    return count > 1 ? this.texts.counted('surnames.side.times', count) : null
  })
  protected readonly through = computed(() => {
    const language = this.texts.phrases.language()
    const people = this.own().flatMap(({ entry: { person, kinship } }) => {
      const relation = this.texts.key('relation.short.is', { kinship: kinship[language] })
      return person === null ? [] : [`${this.texts.person(person)} (${relation})`]
    })
    return this.texts.key('surnames.side.through', { people: this.listed(people) })
  })
  protected readonly facts = computed(() => {
    const { total = 0, longestThread = 0, rank = 0 } = this.shown() ?? {}
    return [
      { label: this.texts.key('surnames.side.people'), value: this.texts.number(total) },
      {
        label: this.texts.key('surnames.side.reach'),
        value: this.texts.counted('surnames.side.generations', longestThread),
      },
      {
        label: this.texts.key('surnames.side.rank'),
        value: this.texts.key('surnames.side.rankValue', { rank: this.texts.number(rank) }),
      },
    ]
  })
  protected readonly everybody = computed(() =>
    this.texts.counted('surnames.side.everybody', this.shown()?.total ?? 0)
  )
  protected readonly commonPath = computed(
    () => `${treePath(this.store.slug() ?? '')}/${COMMON_SURNAMES_PATH}`
  )
  /** The surname goes beside the address, never in it. */
  protected readonly entry = computed(() =>
    entryTextState(surnamesEntryText({ text: '', selected: this.key() }))
  )

  private listed(words: string[]): string {
    return new Intl.ListFormat(this.texts.phrases.language(), { type: 'conjunction' }).format(words)
  }
}
