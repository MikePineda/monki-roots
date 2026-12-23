import { countryName } from '../fan/country_name'
import type { Language } from '../language'
import { LARGEST_IN_FIGURES, numberInWords } from '../number_in_words'
import { lifespanPhrase } from '../thread/lifespan_phrase'
import type { CardAncestor } from './card_ancestor'
import type { CardText, ShareCard } from './share_card'

/** Who one ancestor was: what they are to the viewer, their name, when and where. */
export function ancestorShareCard(
  { name, generations, kinship, countryCode, paths, isLegendary, ...years }: CardAncestor,
  language: Language
): ShareCard {
  const isDated = years.birth !== null || years.death !== null || years.year !== null
  const known: CardText[] = [
    ...(isDated ? [lifespanPhrase(years, language)] : []),
    ...(countryCode === null ? [] : [countryName(countryCode, language)]),
    ...(isLegendary ? [{ key: 'person.legendary', params: {} }] : []),
  ]
  return {
    headline: { key: 'card.ancestor.heading', params: { kinship: kinship[language] } },
    figure: null,
    drawing: { kind: 'steps', steps: generations },
    lines: [
      [name],
      ...(known.length > 0 ? [known] : []),
      ...(paths > 1n
        ? [
            [
              {
                key: `card.ancestor.${paths > LARGEST_IN_FIGURES ? 'countlessPaths' : 'paths'}`,
                params: { count: numberInWords(paths, language) },
              },
            ],
          ]
        : []),
    ],
  }
}
