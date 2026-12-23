import type { GrandparentBranch, LineRanking } from '@monkiroots/shared'
import type { Language } from '../language'
import { numberText } from '../number_text'
import type { NestedPhrase } from '../phrase'
import { yearText } from '../year_text'
import type { CardLine } from './card_line'
import type { ShareCard } from './share_card'

/** The longest line through a grandparent: how far back it goes and in how many generations. */
export function lineShareCard(
  { through, end, endYear, generations, hasLegend }: CardLine,
  { branch, ranking }: { branch: GrandparentBranch; ranking: LineRanking },
  language: Language
): ShareCard {
  const count = numberText(generations, language)
  const said = endYear && yearText({ ...endYear, isEstimate: false }, language)
  return {
    headline: phrase(`card.line.${ranking}.title`),
    figure: endYear ? yearText(endYear, language) : count,
    lines: [
      [
        phrase(`card.line.${ranking}.${said ? 'reaches' : 'undated'}`, {
          side: phrase(
            `card.side.${through ? 'named' : 'unnamed'}.${branch}`,
            through ? { name: through } : {}
          ),
          count,
          ...(said && { year: endYear.isEstimate ? phrase('facts.about', { year: said }) : said }),
        }),
      ],
      ...endOf(end, hasLegend),
    ],
  }
}

function endOf(name: string | null, isLegend: boolean): [NestedPhrase][] {
  if (name !== null) return [[phrase(`card.line.${isLegend ? 'legendEnd' : 'end'}`, { name })]]
  return isLegend ? [[phrase('card.line.legend')]] : []
}

function phrase(key: string, params: NestedPhrase['params'] = {}): NestedPhrase {
  return { key, params }
}
