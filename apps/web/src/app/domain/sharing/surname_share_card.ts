import type { Language } from '../language'
import { numberText } from '../number_text'
import type { NestedPhrase } from '../phrase'
import { yearText } from '../year_text'
import type { CardSurname } from './card_surname'
import type { ShareCard } from './share_card'

/** Since when one surname comes down to the viewer, and through how many. */
export function surnameShareCard(
  { surname, generations, earliestYear, isLastDated, hasLegend }: CardSurname,
  language: Language
): ShareCard {
  const count = numberText(generations, language)
  const year = earliestYear && yearText(earliestYear, language)
  const params: NestedPhrase['params'] = {
    surname,
    ...(generations > 1 && { count }),
    ...(year !== null && { year }),
  }
  return {
    headline: { key: 'card.surname.heading', params: { surname } },
    figure: year ?? count,
    lines: [
      [{ key: `card.surname.${wordingOf({ generations, earliestYear, isLastDated })}`, params }],
      ...(hasLegend
        ? [
            [
              {
                key: generations > 1 ? 'card.line.legend' : 'card.surname.legendaryYear',
                params: {},
              },
            ],
          ]
        : []),
    ],
  }
}

type Reach = Pick<CardSurname, 'generations' | 'earliestYear' | 'isLastDated'>

/** As the page words it: a death alone says "at least", because its person is older. */
function wordingOf({ generations, earliestYear, isLastDated }: Reach): string {
  if (earliestYear === null) return 'undated'
  const isByDeath = earliestYear.event === 'death'
  if (generations === 1) return isByDeath ? 'singleByDeath' : 'single'
  if (!isLastDated) return 'partlyDated'
  return isByDeath ? 'datedByDeath' : 'dated'
}
