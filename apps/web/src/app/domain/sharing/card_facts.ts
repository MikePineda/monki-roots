import { feedFacts, type FeedFact, type TreeGraph } from '@monkiroots/shared'
import { cardCast, type CardCast } from './card_cast'
import { factPeople } from './fact_people'

/** What cards may tell as facts, and whom they may name. */
export interface CardFacts {
  facts: FeedFact[]
  cast: CardCast
}

/**
 * The facts of the feed. `graph` has nothing recorded about the living any more but their
 * place, so no year, country or name comes from them. Where a fact counts ancestors or
 * generations they count like the dead, or their absence would tell on them.
 */
export function cardFacts(graph: TreeGraph, viewerId: string): CardFacts {
  const facts = feedFacts(graph, viewerId)
  const people = facts.flatMap(factPeople).map(({ id }) => id)
  return { facts, cast: cardCast(graph, viewerId, people) }
}
