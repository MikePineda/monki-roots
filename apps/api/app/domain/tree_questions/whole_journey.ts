import {
  birthplaceOf,
  journeyMembers,
  journeyNews,
  journeyRows,
  spanningTree,
} from '@monkiroots/shared'
import type {
  AnnotatedTree,
  GrandparentBranch,
  JourneyNews,
  JourneyRow,
  SpanningTree,
} from '@monkiroots/shared'

export interface WholeJourney {
  /** The parents first. */
  rows: JourneyRow[]
  /** In parallel with `rows`. */
  news: JourneyNews[][]
}

/**
 * The journey page of the app without its map: who was born where, a generation at a
 * time. `null` when the viewer does not have that grandparent.
 */
export function wholeJourney(
  tree: AnnotatedTree,
  viewerId: string,
  branch: GrandparentBranch | null
): WholeJourney | null {
  const { graph } = tree
  const stars: SpanningTree = spanningTree(graph, viewerId)
  const countries = Array.from(
    stars.rows,
    (row) => birthplaceOf(graph, graph.persons[row]).countryCode
  )
  const filter = { branch, follow: null }
  const members = journeyMembers(graph, stars, countries, filter)
  if (members === null) return null
  const rows = journeyRows(tree, stars, countries, members, filter)
  return { rows, news: journeyNews(rows, countries[0]) }
}
