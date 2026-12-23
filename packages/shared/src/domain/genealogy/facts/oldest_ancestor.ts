import { ancestorsInOrder } from '../ancestor_order.ts'
import type { EstimatedYear } from '../estimated_year.ts'
import { personIndex } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { datedYear } from './dated_year.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'

export interface OldestAncestorFact {
  kind: 'oldest_ancestor'
  person: FactPerson
  year: EstimatedYear
}

/** The ancestor with the earliest date of their own; the smallest id among equals. */
export function oldestAncestor(graph: TreeGraph, viewerId: string): OldestAncestorFact | null {
  const viewer = personIndex(graph, viewerId)
  let oldest: OldestAncestorFact | null = null
  for (const row of ancestorsInOrder(graph, viewer)) {
    const person = row === viewer ? null : factPerson(graph.persons[row])
    const year = datedYear(graph.persons[row])
    if (person === null || year === null) continue
    if (
      oldest === null ||
      year.year < oldest.year.year ||
      (year.year === oldest.year.year && person.id < oldest.person.id)
    ) {
      oldest = { kind: 'oldest_ancestor', person, year }
    }
  }
  return oldest
}
