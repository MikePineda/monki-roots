import type { FactPerson, FeedFact } from '@monkiroots/shared'
import { factCards } from '../facts/fact_card'
import type { Language } from '../language'
import type { NestedPhrase } from '../phrase'
import type { CardCast } from './card_cast'
import type { CardFacts } from './card_facts'
import { factPeople } from './fact_people'
import type { ShareCard } from './share_card'

/** The page says "your", "you" or "we" in these. The others are the same for everybody. */
const TITLES_OF_THEIR_OWN: ReadonlySet<FeedFact['kind']> = new Set<FeedFact['kind']>([
  'born_on_the_viewers_day',
  'countries_of_origin',
  'known_ancestors_by_generation',
])

/**
 * The card of a fact, in the voice of whoever sends it. `null` when it cannot be told
 * without a name, a date or a place of somebody living: then it is not offered.
 */
export function factShareCard(
  fact: FeedFact,
  cast: CardCast,
  language: Language
): ShareCard | null {
  const shareable = withoutTheLiving(fact, cast)
  if (shareable === null) return null
  // The address is for the link of the page: nothing of it goes into the card.
  const [card] = factCards([shareable], '', language, (person) => called(person, cast, language))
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
  language: Language
): ReadonlyMap<string, ShareCard> {
  return new Map(
    facts.flatMap((fact) => {
      const card = factShareCard(fact, cast, language)
      return card === null ? [] : [[fact.kind, card] as const]
    })
  )
}

/** The fact as a card may tell it. */
function withoutTheLiving(fact: FeedFact, cast: CardCast): FeedFact | null {
  const called = factPeople(fact).map(({ id }) => cast.people.get(id)?.as)
  const allNamed = called.every((as) => as === 'named')
  switch (fact.kind) {
    // The relationship is in the sentence anyway.
    case 'deepest_line_by_grandparent':
      return allNamed ? fact : { ...fact, grandparent: null }
    // These say nothing about the person but who they are.
    case 'ancestors_reached_by_several_paths':
    case 'largest_family':
      return called.every((as) => as === 'named' || as === 'relative') ? fact : null
    // The day of one and the distance of the other are measured from the birth of the viewer.
    case 'born_on_the_viewers_day':
    case 'farthest_birthplace':
      return allNamed && !cast.viewerIsLiving ? fact : null
    // A year, an age, a place or the given name itself: a relationship would not hide them.
    default:
      return allNamed ? fact : null
  }
}

function called(person: FactPerson, cast: CardCast, language: Language): string | NestedPhrase {
  const known = cast.people.get(person.id)
  if (known?.as === 'named') return known.name
  if (known?.as === 'relative') {
    return { key: 'card.relation.is', params: { kinship: known.kinship[language] } }
  }
  // `withoutTheLiving` lets nobody else through; a name is never the way out.
  return { key: 'card.relation.self', params: {} }
}
