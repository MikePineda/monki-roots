import type { GrandparentBranch } from '@monkiroots/shared'
import type { TreeQueryEngine } from '../app/core/tree/tree_query_engine'
import type { Language } from '../app/domain/language'
import { bornInAll } from '../app/domain/origins/origin_counts'
import type { WorldMap } from '../app/domain/origins/world_map'
import type { ViewerSides } from '../app/domain/tree/branch_words'
import { ancestorShareCard } from '../app/domain/sharing/ancestor_share_card'
import { CARD_SURNAME_LEVELS } from '../app/domain/sharing/card_surname_level'
import { factShareCards } from '../app/domain/sharing/fact_share_card'
import { fanShareCard } from '../app/domain/sharing/fan_share_card'
import { generationsShareCard } from '../app/domain/sharing/generations_share_card'
import { lineShareCard } from '../app/domain/sharing/line_share_card'
import { numbersShareCard } from '../app/domain/sharing/numbers_share_card'
import { originsShareCard } from '../app/domain/sharing/origins_share_card'
import type { ShareCard } from '../app/domain/sharing/share_card'
import { skyShareCard } from '../app/domain/sharing/sky_share_card'
import { surnameShareCard } from '../app/domain/sharing/surname_share_card'
import { surnamesShareCard } from '../app/domain/sharing/surnames_share_card'
import { timelineShareCard } from '../app/domain/sharing/timeline_share_card'
import { catalogText } from './catalog-text'

const BRANCHES: GrandparentBranch[] = [
  'fathersFather',
  'fathersMother',
  'mothersFather',
  'mothersMother',
]
const WORLD: WorldMap = {
  ...{ width: 8, height: 4, outline: 'M', graticule: 'M', land: 'M', countries: [] },
}
const UNTIL_YEAR = 2026
/** Around all of them the living of the synthetic trees were alive too. */
export const CARD_YEARS = [1800, 1900, 1950, 1980, 2010, UNTIL_YEAR]

/**
 * Every card this viewer could send, by what it tells. `sides` is what the pages hand to
 * the cards that name a branch: whether the tree knows which side of the viewer it is.
 */
export function cardsOf(
  engine: Pick<TreeQueryEngine, 'answer'>,
  viewerId: string,
  language: Language,
  personIds: readonly string[],
  sides: ViewerSides = 'recorded'
) {
  const cards = new Map<string, ShareCard>(
    factShareCards(engine.answer({ kind: 'cardFacts', viewerId }), language, sides)
  )
  for (const ranking of ['total', 'documented'] as const) {
    for (const branch of BRANCHES) {
      const line = engine.answer({ kind: 'cardLine', viewerId, branch, ranking })
      if (line) {
        const card = lineShareCard(line, { branch, ranking }, language, sides)
        cards.set(`${ranking} line, ${branch}`, card)
      }
    }
  }
  const numbers = numbersShareCard(engine.answer({ kind: 'cardNumbers', viewerId }), language)
  if (numbers) cards.set('numbers', numbers)
  for (const { century, countries } of engine.answer({ kind: 'cardOrigins', viewerId })) {
    const params = { count: String(bornInAll(countries)), countries: String(countries.length) }
    const sentence = catalogText({ key: 'card.map.born.other', params }, language)
    const map = { world: WORLD, origins: countries }
    const card = originsShareCard({ countries: params.countries, sentence, map })
    if (countries.length > 0) cards.set(`map, century ${century}`, card)
  }
  const fan = engine.answer({ kind: 'cardFan', viewerId })
  if (fan) cards.set('fan', fanShareCard(fan, language))
  const sky = engine.answer({ kind: 'cardSky', viewerId })
  if (sky) cards.set('sky', skyShareCard(sky, language))
  const known = engine.answer({ kind: 'cardGenerations', viewerId })
  const generations = generationsShareCard(known, language)
  if (generations) cards.set('generations', generations)
  for (const year of CARD_YEARS) {
    const timeline = engine.answer({
      ...{ kind: 'cardTimeline', viewerId, year, untilYear: UNTIL_YEAR },
    })
    if (timeline) cards.set(`timeline, ${year}`, timelineShareCard(timeline, language))
  }
  for (const level of CARD_SURNAME_LEVELS) {
    const surnames = engine.answer({ kind: 'cardSurnames', viewerId, level })
    if (surnames) cards.set(`surnames, level ${level}`, surnamesShareCard(surnames, language))
  }
  for (const page of [0, 1]) {
    const { rows } = engine.answer({ kind: 'surnameRanking', viewerId, text: null, page })
    for (const { key } of rows) {
      const surname = engine.answer({ kind: 'cardSurname', viewerId, key })
      if (surname) cards.set(`surname ${key}`, surnameShareCard(surname, language))
    }
  }
  for (const personId of personIds) {
    const ancestor = engine.answer({ kind: 'cardAncestor', viewerId, personId })
    if (ancestor) cards.set(`ancestor ${personId}`, ancestorShareCard(ancestor, language))
  }
  return cards
}
