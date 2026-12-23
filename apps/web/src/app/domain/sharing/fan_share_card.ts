import type { Language } from '../language'
import { numberText } from '../number_text'
import type { CardFan } from './card_fan'
import type { ShareCard } from './share_card'

/** How many of the places of the fan are filled. */
export function fanShareCard({ generations, known }: CardFan, language: Language): ShareCard {
  const count = (value: number) => numberText(value, language)
  return {
    headline: { key: 'card.fan.heading', params: {} },
    figure: null,
    drawing: { kind: 'fan', generations, known },
    lines: [
      [
        {
          key: 'card.fan.finding',
          params: {
            known: count(known.length),
            total: count(2 ** (generations + 1) - 2),
            generations: count(generations),
          },
        },
      ],
      [{ key: 'card.deadOnly', params: {} }],
    ],
  }
}
