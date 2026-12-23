import type { Language } from '../language'
import { numberText } from '../number_text'
import type { NestedPhrase } from '../phrase'
import { yearText } from '../year_text'
import type { CardSurname } from './card_surname'
import type { ShareCard } from './share_card'

/** Since when one surname comes down to the viewer, and through how many. */
export function surnameShareCard(
  { surname, generations, earliestYear, isLastDated }: CardSurname,
  language: Language
): ShareCard {
  const count = numberText(generations, language)
  const year =
    earliestYear === null ? null : yearText({ year: earliestYear, isEstimate: false }, language)
  const wording =
    year === null ? 'undated' : generations === 1 ? 'single' : isLastDated ? 'dated' : 'partlyDated'
  const params: NestedPhrase['params'] = {
    surname,
    ...(generations > 1 && { count }),
    ...(year !== null && { year }),
  }
  return {
    headline: { key: 'card.surname.heading', params: { surname } },
    figure: year ?? count,
    lines: [[{ key: `card.surname.${wording}`, params }]],
  }
}
