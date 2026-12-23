import type { Language } from '../language'
import { numberText } from '../number_text'
import type { NestedPhrase } from '../phrase'
import { pluralKey } from '../plural_key'
import type { TreeSummary } from '../tree/tree_summary'
import { yearText } from '../year_text'
import type { CardCast } from './card_cast'
import type { ShareCard } from './share_card'

/** "My tree in numbers". It never says zero; without ancestors there is no card. */
export function numbersShareCard(
  { stats, earliest, earliestYear }: Pick<TreeSummary, 'stats' | 'earliest' | 'earliestYear'>,
  cast: CardCast,
  language: Language
): ShareCard | null {
  if (stats.distinctAncestors === 0) return null
  const counted = (name: string, count: number, params: NestedPhrase['params'] = {}) => ({
    key: pluralKey(name, count, language),
    params: { count: numberText(count, language), ...params },
  })
  const more = [
    ...(stats.distinctBirthCountries > 0
      ? [counted('map.countries', stats.distinctBirthCountries)]
      : []),
    ...(stats.distinctSurnames > 0
      ? [counted('card.numbers.surnames', stats.distinctSurnames)]
      : []),
    ...(earliestYear && earliest && !earliest.living
      ? [{ key: 'card.numbers.oldest', params: { year: yearText(earliestYear, language) } }]
      : []),
  ]
  return {
    headline: { key: 'card.title', params: {} },
    figure: numberText(stats.distinctAncestors, language),
    lines: [
      [
        counted('card.numbers.ancestors', stats.distinctAncestors, {
          generations: counted('card.numbers.generations', stats.deepestGeneration),
        }),
      ],
      ...(more.length > 0 ? [more] : []),
    ],
    treeName: cast.treeName,
  }
}
