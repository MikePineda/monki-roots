import type { GrandparentBranch, LineRanking } from '@monkiroots/shared'
import type { Language } from '../language'
import { numberText } from '../number_text'
import type { NestedPhrase } from '../phrase'
import type { AncestorLineView } from '../tree/ancestor_line_view'
import { yearText } from '../year_text'
import type { CardCast } from './card_cast'
import type { ShareCard } from './share_card'

/** Who a card of this line would like to name: the grandparent and the last person. */
export function linePeople({ persons }: AncestorLineView): string[] {
  return [persons.at(2), persons.at(-1)].flatMap((person) => person?.id ?? [])
}

/** The longest line through a grandparent: how far back it goes and in how many generations. */
export function lineShareCard(
  line: AncestorLineView,
  { branch, ranking }: { branch: GrandparentBranch; ranking: LineRanking },
  cast: CardCast,
  language: Language
): ShareCard | null {
  const grandparent = line.persons.at(2)
  const last = line.persons.at(-1)
  if (grandparent === undefined || last === undefined) return null
  const nameOf = (id: string) => {
    const person = cast.people.get(id)
    return person?.as === 'named' ? person.name : null
  }
  const through = nameOf(grandparent.id)
  const end = nameOf(last.id)
  // The year of somebody living stays in the app, an estimate too.
  const year = last.living ? null : last.year
  const count = numberText(line.generations, language)
  const said = year && yearText({ ...year, isEstimate: false }, language)
  return {
    headline: phrase(`share.line.${ranking}.title`),
    figure: year ? yearText(year, language) : count,
    lines: [
      [
        phrase(`share.line.${ranking}.${said ? 'reaches' : 'undated'}`, {
          side: phrase(
            `share.side.${through ? 'named' : 'unnamed'}.${branch}`,
            through ? { name: through } : {}
          ),
          count,
          ...(said && { year: year!.isEstimate ? phrase('facts.about', { year: said }) : said }),
        }),
      ],
      ...endOf(end, line.legendStartsAt !== null),
    ],
    treeName: cast.treeName,
  }
}

function endOf(name: string | null, isLegend: boolean): [NestedPhrase][] {
  if (name !== null) return [[phrase(`share.line.${isLegend ? 'legendEnd' : 'end'}`, { name })]]
  return isLegend ? [[phrase('share.line.legend')]] : []
}

function phrase(key: string, params: NestedPhrase['params'] = {}): NestedPhrase {
  return { key, params }
}
