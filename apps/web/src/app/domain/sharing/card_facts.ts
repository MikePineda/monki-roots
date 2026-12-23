import {
  countAncestorPaths,
  feedFacts,
  longestLines,
  NO_PERSON,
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
 * nothing recorded about the living any more; the three facts of the core that
 * count positions, whoever fills them, are counted again here or left out.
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
    case 'known_ancestors_by_generation': {
      const { lastComplete, firstSparse } = fact
      const living = generationsWithTheLiving(
        graph,
        viewerId,
        (firstSparse ?? lastComplete)?.generation ?? 0
      )
      // "I know them all" counts every generation up to that one.
      const complete =
        lastComplete && living.every((at) => at > lastComplete.generation) ? lastComplete : null
      const sparse = firstSparse && !living.includes(firstSparse.generation) ? firstSparse : null
      return complete || sparse ? { ...fact, lastComplete: complete, firstSparse: sparse } : null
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

/** Generations, up to the `last` one, where an ancestor is alive. */
function generationsWithTheLiving(graph: TreeGraph, viewerId: string, last: number): number[] {
  const found: number[] = []
  let current = new Set([personIndex(graph, viewerId)])
  for (let generation = 1; generation <= last; generation++) {
    const above = new Set<number>()
    for (const row of current) {
      for (const parent of [graph.fatherOf[row], graph.motherOf[row]]) {
        if (parent !== NO_PERSON) above.add(parent)
      }
    }
    if ([...above].some((row) => graph.persons[row].living)) found.push(generation)
    current = above
  }
  return found
}
