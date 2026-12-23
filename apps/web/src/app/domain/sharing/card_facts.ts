import {
  countAncestorPaths,
  feedFacts,
  longestLines,
  personIndex,
  type FeedFact,
  type TreeGraph,
} from '@monkiroots/shared'
import type { ViewerPerspective } from '../tree/viewer_perspective'
import { cardCast, type CardCast } from './card_cast'
import { factPeople } from './fact_people'

/** What cards may tell as facts, and what they may call the persons in them. */
export interface CardFacts {
  facts: FeedFact[]
  cast: CardCast
}

/**
 * The facts of the feed as if nobody were alive in the tree. `graph` has
 * nothing recorded about the living any more. How many ancestors are recorded in each
 * generation stays as it is: the living count there, or their absence would tell on them.
 */
export function cardFacts(graph: TreeGraph, viewer: ViewerPerspective): CardFacts {
  const facts = feedFacts(graph, viewer.viewerId).flatMap(
    (fact) => withoutTheLiving(fact, graph, viewer.viewerId) ?? []
  )
  const people = facts.flatMap(factPeople).map(({ id }) => id)
  return { facts, cast: cardCast(graph, viewer, people) }
}

function withoutTheLiving(fact: FeedFact, graph: TreeGraph, viewerId: string): FeedFact | null {
  switch (fact.kind) {
    case 'ancestors_reached_by_several_paths': {
      let count = 0
      for (const [id, paths] of countAncestorPaths(graph, viewerId)) {
        if (paths > 1n && !graph.persons[personIndex(graph, id)].living) count++
      }
      return count === 0 ? null : { ...fact, count }
    }
    case 'deepest_line_by_grandparent': {
      const [line] = longestLines(graph, viewerId).byGrandparent[fact.branch]
      const end = line && graph.persons[personIndex(graph, line.personIds.at(-1)!)]
      return !end || end.living ? null : fact
    }
    default:
      return fact
  }
}
