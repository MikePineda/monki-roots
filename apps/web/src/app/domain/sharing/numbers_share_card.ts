import type { Language } from '../language'
import { numberText } from '../number_text'
import type { NestedPhrase } from '../phrase'
import { pluralKey } from '../plural_key'
import { yearText } from '../year_text'
import type { CardNumbers } from './card_numbers'
import type { ShareCard } from './share_card'

/** "My tree in numbers". It never says zero, and with nothing but the count there is no card. */
export function numbersShareCard(
  numbers: CardNumbers | null,
  language: Language
): ShareCard | null {
  if (numbers === null) return null
  const { ancestors, generations, countries, surnames, oldestYear } = numbers
  const counted = (name: string, count: number, params: NestedPhrase['params'] = {}) => ({
    key: pluralKey(name, count, language),
    params: { count: numberText(count, language), ...params },
  })
  const more = [
    ...(countries > 0 ? [counted('map.countries', countries)] : []),
    ...(surnames > 0 ? [counted('card.numbers.surnames', surnames)] : []),
    ...(oldestYear
      ? [{ key: 'card.numbers.oldest', params: { year: yearText(oldestYear, language) } }]
      : []),
  ]
  if (more.length === 0) return null
  return {
    headline: { key: 'card.title', params: {} },
    figure: numberText(ancestors, language),
    lines: [
      [
        counted('card.numbers.ancestors', ancestors, {
          generations: counted('card.numbers.generations', generations),
        }),
      ],
      more,
    ],
  }
}
