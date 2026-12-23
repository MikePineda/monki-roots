import type { Language } from '../language'
import { numberText } from '../number_text'
import { pluralKey } from '../plural_key'
import type { CardSky } from './card_sky'
import type { ShareCard } from './share_card'

/** "My sky": a star for each known ancestor, and how many there are. */
export function skyShareCard(sky: CardSky, language: Language): ShareCard {
  const { ancestors, generations, x, y, hangsFrom, magnitudes } = sky
  const count = numberText(generations, language)
  return {
    headline: { key: 'card.sky.heading', params: {} },
    figure: null,
    drawing: { kind: 'sky', x, y, hangsFrom, magnitudes },
    lines: [
      [
        {
          key: pluralKey('card.sky.finding', ancestors, language),
          params: {
            count: numberText(ancestors, language),
            generations: {
              key: pluralKey('card.numbers.generations', generations, language),
              params: { count },
            },
          },
        },
      ],
    ],
  }
}
