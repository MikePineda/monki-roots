import { ancestorsInOrder } from '../ancestor_order.ts'
import { ageAtDeath, LONGEST_ASSUMED_LIFE } from '../lifespan.ts'
import { personIndex } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'

export interface LongestLivedAncestorFact {
  kind: 'longest_lived_ancestor'
  person: FactPerson
  /** From the years alone, so it can be one too many. */
  age: number
}

/**
 * The ancestor who reached the greatest age; the smallest id among equals.
 * A life longer than `LONGEST_ASSUMED_LIFE` is a wrong date or a legend.
 */
export function longestLivedAncestor(
  graph: TreeGraph,
  viewerId: string
): LongestLivedAncestorFact | null {
  const viewer = personIndex(graph, viewerId)
  let longest: LongestLivedAncestorFact | null = null
  for (const row of ancestorsInOrder(graph, viewer)) {
    const person = row === viewer ? null : factPerson(graph.persons[row])
    const age = ageAtDeath(graph.persons[row])
    if (person === null || age === null || age === 0 || age > LONGEST_ASSUMED_LIFE) continue
    if (
      longest === null ||
      age > longest.age ||
      (age === longest.age && person.id < longest.person.id)
    ) {
      longest = { kind: 'longest_lived_ancestor', person, age }
    }
  }
  return longest
}
