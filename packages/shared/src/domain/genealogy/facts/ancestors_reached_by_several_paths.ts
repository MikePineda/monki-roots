import { personIndex } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { mostRepeatedAncestor } from '../pedigree_collapse.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

export interface AncestorsReachedBySeveralPathsFact {
  kind: 'ancestors_reached_by_several_paths'
  /** Different ancestors reached by two paths or more. */
  count: number
  /** The one with the most paths. */
  person: FactPerson
  /** Has no limit, so JSON cannot carry it; a structured clone can. */
  pathCount: bigint
}

/** `null` also when the ancestor with the most paths cannot be named. */
export function ancestorsReachedBySeveralPaths(
  graph: TreeGraph,
  viewerId: string
): AncestorsReachedBySeveralPathsFact | null {
  const most = mostRepeatedAncestor(graph, viewerId, viewerAncestry(graph, viewerId).everybody)
  if (most === null) return null
  const { personId, pathCount, repeatedAncestors } = most
  const person = factPerson(graph.persons[personIndex(graph, personId)])
  if (person === null) return null
  return {
    kind: 'ancestors_reached_by_several_paths',
    count: repeatedAncestors,
    person,
    pathCount,
  }
}
