import { personIndex } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { repeatedAncestorsOf } from '../pedigree_collapse.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'

export interface AncestorsReachedBySeveralPathsFact {
  kind: 'ancestors_reached_by_several_paths'
  /** Different ancestors reached by two paths or more. */
  count: number
  /** The one with the most paths. */
  person: FactPerson
  pathCount: bigint
}

/** `null` also when the ancestor with the most paths cannot be named. */
export function ancestorsReachedBySeveralPaths(
  graph: TreeGraph,
  viewerId: string
): AncestorsReachedBySeveralPathsFact | null {
  const repeatedAncestors = repeatedAncestorsOf(graph, viewerId)
  if (repeatedAncestors.length === 0) return null
  const [{ personId, pathCount }] = repeatedAncestors
  const person = factPerson(graph.persons[personIndex(graph, personId)])
  if (person === null) return null
  return {
    kind: 'ancestors_reached_by_several_paths',
    count: repeatedAncestors.length,
    person,
    pathCount,
  }
}
