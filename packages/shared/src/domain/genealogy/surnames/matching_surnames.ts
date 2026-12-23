import type { TreeGraph } from '../tree_graph.ts'
import { describeGroups } from './ancestor_surnames.ts'
import type { AncestorSurname, AncestorSurnamesOptions } from './ancestor_surnames.ts'
import { matchingGroups } from './matching_groups.ts'
import { surnameGroups } from './surname_groups.ts'

export interface MatchingSurnames {
  /** How many contain the text, whatever the page. */
  total: number
  /** Those that start with it first, and then as in `ancestorSurnames`. */
  surnames: AncestorSurname[]
}

/** The page of `ancestorSurnames` for those that contain a text, in the order of `findSurname`. */
export function matchingSurnames(
  graph: TreeGraph,
  viewerId: string,
  text: string,
  options: AncestorSurnamesOptions = {}
): MatchingSurnames {
  const all = surnameGroups(graph, viewerId)
  const found = matchingGroups(all.groups, text)
  return { total: found.length, surnames: describeGroups(graph, all, found, options) }
}
