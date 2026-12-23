import type { TreeGraph } from '../tree_graph.ts'
import { ancestorsReachedBySeveralPaths } from './ancestors_reached_by_several_paths.ts'
import type { AncestorsReachedBySeveralPathsFact } from './ancestors_reached_by_several_paths.ts'
import { deepestLineByGrandparent } from './deepest_line_by_grandparent.ts'
import type { DeepestLineByGrandparentFact } from './deepest_line_by_grandparent.ts'
import { longestLivedAncestor } from './longest_lived_ancestor.ts'
import type { LongestLivedAncestorFact } from './longest_lived_ancestor.ts'
import { mostRepeatedGivenName } from './most_repeated_given_name.ts'
import type { MostRepeatedGivenNameFact } from './most_repeated_given_name.ts'
import { oldestAncestor } from './oldest_ancestor.ts'
import type { OldestAncestorFact } from './oldest_ancestor.ts'

/** One true sentence about the tree, as values: the wording belongs to the UI. */
export type TreeFact =
  | OldestAncestorFact
  | LongestLivedAncestorFact
  | MostRepeatedGivenNameFact
  | AncestorsReachedBySeveralPathsFact
  | DeepestLineByGrandparentFact

/** The order is part of what "the fact of the day" depends on: add at the end. */
const GENERATORS: readonly ((graph: TreeGraph, viewerId: string) => TreeFact | null)[] = [
  oldestAncestor,
  longestLivedAncestor,
  mostRepeatedGivenName,
  ancestorsReachedBySeveralPaths,
  deepestLineByGrandparent,
]

/** Every fact this tree can tell the viewer. None names a living person. */
export function treeFacts(graph: TreeGraph, viewerId: string): TreeFact[] {
  return GENERATORS.map((generate) => generate(graph, viewerId)).filter((fact) => fact !== null)
}
