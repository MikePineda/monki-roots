import type { EstimatedYear } from '../estimated_year.ts'
import { NO_PERSON } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { datedYear } from './dated_year.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

export interface OldestAncestorFact {
  kind: 'oldest_ancestor'
  person: FactPerson
  year: EstimatedYear
}

/** The ancestor with the earliest credible date of their own; the smallest id among equals. */
export function oldestAncestor(graph: TreeGraph, viewerId: string): OldestAncestorFact | null {
  const { persons } = graph
  const { nameable, birthYears, deathYears } = viewerAncestry(graph, viewerId)
  let oldest = NO_PERSON
  let oldestYear = Number.POSITIVE_INFINITY
  for (const row of nameable) {
    const year = Number.isNaN(birthYears[row]) ? deathYears[row] : birthYears[row]
    if (year < oldestYear || (year === oldestYear && persons[row].id < persons[oldest].id)) {
      oldest = row
      oldestYear = year
    }
  }
  if (oldest === NO_PERSON) return null
  // Only the winner's date is read whole, to tell whether it is an estimate.
  return {
    kind: 'oldest_ancestor',
    person: factPerson(persons[oldest])!,
    year: datedYear(graph, oldest)!,
  }
}
