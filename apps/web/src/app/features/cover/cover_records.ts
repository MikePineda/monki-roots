import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import type { FeedFact } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { entryTextState } from '../../core/navigation/entry_text'
import { TreeStore } from '../../core/tree/tree.store'
import { factCards } from '../../domain/facts/fact_card'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtStatRowComponent } from '../../shared/ui/stat-row/stat-row.component'

/** The facts that are one value, in the order of the rows, by the end of their test id. */
const RECORDS: Partial<Record<FeedFact['kind'], string>> = {
  oldest_ancestor: 'oldest',
  longest_lived_ancestor: 'longestLife',
  most_repeated_given_name: 'repeatedName',
}

/** Three facts as a measure and its value: each row leads to the page behind the fact. */
@Component({
  selector: 'app-cover-records',
  imports: [RouterLink, RtCardComponent, RtListComponent, RtStatRowComponent, TranslocoPipe],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (rows().length > 0) {
      <rt-card padding="rows" [label]="'facts.title' | transloco">
        <ul rt-list>
          @for (row of rows(); track row.id) {
            <li>
              <a
                rt-stat-row
                [attr.data-testid]="'cover.' + row.id"
                [routerLink]="row.path"
                [queryParams]="row.query"
                [state]="row.state"
                [label]="row.label"
                [value]="row.value"
              ></a>
            </li>
          }
        </ul>
      </rt-card>
    }
  `,
})
export class CoverRecords {
  private readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)

  /** Every fact of the tree; none until they are here. */
  readonly facts = input.required<readonly FeedFact[]>()

  protected readonly rows = computed(() => {
    const { texts } = this
    const cards = factCards(this.facts(), this.store.slug() ?? '', texts.language())
    return Object.entries(RECORDS).flatMap(([kind, id]) => {
      const card = cards.find((one) => one.kind === kind)
      const value = this.valueOf(kind) ?? (card?.figure && texts.say(card.figure))
      if (!card || !value) return []
      const { path, query, searchText } = card.destination
      return {
        ...{ id, value, path, query, label: texts.key(card.title) },
        state: searchText ? entryTextState(searchText) : undefined,
      }
    })
  })

  /** The figure of a repeated name is how many times: here it needs the name as well. */
  private valueOf(kind: string): string | null {
    const fact = this.facts().find((one) => one.kind === kind)
    if (fact?.kind !== 'most_repeated_given_name') return null
    const language = this.texts.language()
    return this.texts.key(pluralKey('cover.repeatedName', fact.count, language), {
      name: fact.givenName,
      count: numberText(fact.count, language),
    })
  }
}
