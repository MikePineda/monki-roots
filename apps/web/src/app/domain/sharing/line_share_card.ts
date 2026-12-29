import type { GrandparentBranch, LineRanking } from '@monkiroots/shared'
import type { Language } from '../language'
import { numberText } from '../number_text'
import type { NestedPhrase } from '../phrase'
import { yearText } from '../year_text'
import type { CardLine } from './card_line'
import type { ShareCard } from './share_card'
import { branchWord, type ViewerSides } from '../tree/branch_words'

/** The longest line through a grandparent: how far back it goes and in how many generations. */
export function lineShareCard(
  { end, endYear, generations, hasLegend }: CardLine,
  { branch, ranking }: { branch: GrandparentBranch; ranking: LineRanking },
  language: Language,
  sides: ViewerSides = 'recorded'
): ShareCard {
  const count = numberText(generations, language)
  const said = endYear && yearText({ ...endYear, isEstimate: false }, language)
  return {
    headline: phrase(`card.line.${ranking}.title`),
    figure: endYear ? yearText(endYear, language) : count,
    lines: [
      [
        phrase(`card.line.${ranking}.${said ? 'reaches' : 'undated'}`, {
          // Never the name: without one for the living, it would say that this one died.
          side: phrase(`card.side.${branchWord(branch, sides)}`),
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
