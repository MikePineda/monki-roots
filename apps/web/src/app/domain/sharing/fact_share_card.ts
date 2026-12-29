import type { FeedFact } from '@monkiroots/shared'
import { factCards } from '../facts/fact_card'
import type { Language } from '../language'
import type { CardCast } from './card_cast'
import type { CardFacts } from './card_facts'
import { factPeople } from './fact_people'
import type { ShareCard } from './share_card'
import type { ViewerSides } from '../tree/branch_words'

/** The page says "your", "you" or "we" in these. The others are the same for everybody. */
const TITLES_OF_THEIR_OWN: ReadonlySet<FeedFact['kind']> = new Set<FeedFact['kind']>([
  'born_on_the_viewers_day',
  'countries_of_origin',
  'known_ancestors_by_generation',
])

/**
 * The card of a fact, in the voice of whoever sends it. `null` when it needs
 * somebody living: then it is not offered.
 */
export function factShareCard(
  fact: FeedFact,
  cast: CardCast,
  language: Language,
  sides: ViewerSides = 'recorded'
): ShareCard | null {
  const shareable = withoutTheLiving(fact, cast)
  if (shareable === null) return null
  // The address is for the link of the page: nothing of it goes into the card.
  const [card] = factCards([shareable], '', language, ({ id }) => cast.names.get(id)!, sides)
  if (card === undefined) return null
  return {
    headline: {
      key: TITLES_OF_THEIR_OWN.has(fact.kind) ? `card.${card.title}` : card.title,
      params: {},
    },
    figure: card.figure,
    // Every sentence of the page has a twin in the first person. Its blanks are numbers, years and names.
    lines: [[{ ...card.sentence, key: `card.${card.sentence.key}` }]],
  }
}

/** The cards of all the facts that can be told, by the kind of the fact. */
export function factShareCards(
  { facts, cast }: CardFacts,
  language: Language,
  sides: ViewerSides = 'recorded'
): ReadonlyMap<string, ShareCard> {
  return new Map(
    facts.flatMap((fact) => {
      const card = factShareCard(fact, cast, language, sides)
      return card === null ? [] : [[fact.kind, card] as const]
    })
  )
}

/** The fact as a card may tell it: whoever is in it has a name, and so has died. */
function withoutTheLiving(fact: FeedFact, cast: CardCast): FeedFact | null {
  // The branch says who it is. A name would say that this grandparent died.
  if (fact.kind === 'deepest_line_by_grandparent') return { ...fact, grandparent: null }
  if (!factPeople(fact).every(({ id }) => cast.names.has(id))) return null
  // The day of one and the distance of the other are measured from the birth of the viewer.
  const isFromTheViewer =
    fact.kind === 'born_on_the_viewers_day' || fact.kind === 'farthest_birthplace'
  return isFromTheViewer && cast.viewerIsLiving ? null : fact
}
