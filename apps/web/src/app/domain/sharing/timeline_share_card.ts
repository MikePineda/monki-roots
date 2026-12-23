import type { Language } from '../language'
import { numberText } from '../number_text'
import { pluralKey } from '../plural_key'
import { periodText } from '../timeline/period_text'
import { yearText } from '../year_text'
import type { CardTimeline } from './card_timeline'
import type { ShareCard } from './share_card'

/** Who was alive in one year, among the periods around it. */
export function timelineShareCard(
  { year, alive, periodYears, periods, hasEstimates }: CardTimeline,
  language: Language
): ShareCard {
  const tallest = Math.max(1, ...periods.map(({ total }) => total))
  return {
    headline: { key: 'card.years.heading', params: {} },
    figure: null,
    drawing: {
      kind: 'periods',
      bars: periods.map((period) => ({
        label: periodText(period, periodYears, language),
        count: numberText(period.total, language),
        share: period.total / tallest,
        isChosen: period.from <= year && year <= period.to,
      })),
    },
    lines: [
      [
        {
          key: pluralKey('card.years.alive', alive, language),
          params: {
            year: yearText({ year, isEstimate: false }, language),
            count: numberText(alive, language),
          },
        },
      ],
      ...(hasEstimates ? [[{ key: 'card.years.estimates', params: {} }]] : []),
    ],
  }
}
