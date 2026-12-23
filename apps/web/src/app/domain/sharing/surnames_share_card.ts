import type { Language } from '../language'
import { numberText } from '../number_text'
import type { CardSurnames } from './card_surnames'
import type { ShareCard } from './share_card'

/** "My eight surnames", as a list that says which ones are not in it. */
export function surnamesShareCard(
  { level, surnames }: CardSurnames,
  language: Language
): ShareCard {
  const count = numberText(surnames.length, language)
  return {
    headline: { key: 'card.ledger.heading', params: { count } },
    figure: null,
    drawing: {
      kind: 'ledger',
      entries: surnames.map((surname, at) => ({
        number: numberText(at + 1, language),
        text: surname ?? { key: 'card.ledger.missing', params: {} },
        isMissing: surname === null,
      })),
    },
    lines: [
      [
        {
          key: 'card.ledger.from',
          params: { count, name: { key: `lineEnds.generations.name.${level}`, params: {} } },
        },
      ],
    ],
  }
}
