import { bestKnownYear } from './lifespan.ts'
import { NO_PERSON } from './tree_graph.ts'
import type { TreeGraph } from './tree_graph.ts'

/**
 * How far a person can be trusted: `documented` has sources, `unsourced` has
 * none (or nobody counted them), `legendary` is too old or too vague to prove.
 */
export type Reliability = 'documented' | 'unsourced' | 'legendary'

/** Persons known only from before this year are legendary. */
export const DEFAULT_LEGEND_CUTOFF_YEAR = 1500

/** Reliability by graph position. */
export function reliabilityArray(
  graph: TreeGraph,
  cutoffYear: number = DEFAULT_LEGEND_CUTOFF_YEAR
): Reliability[] {
  const { persons, topologicalOrder, fatherOf, motherOf } = graph
  /** 1 when the person or somebody above them has a year from the cutoff on. */
  const reachesHistory = new Uint8Array(persons.length)
  const result = new Array<Reliability>(persons.length)

  // Parents first: an undated person depends on everybody above them.
  for (let at = topologicalOrder.length - 1; at >= 0; at--) {
    const index = topologicalOrder[at]
    const person = persons[index]
    const year = bestKnownYear(person)
    const historyAbove =
      (fatherOf[index] !== NO_PERSON && reachesHistory[fatherOf[index]] === 1) ||
      (motherOf[index] !== NO_PERSON && reachesHistory[motherOf[index]] === 1)
    if (historyAbove || (year !== null && year >= cutoffYear)) reachesHistory[index] = 1

    const isLegendary = !person.living && (year === null ? !historyAbove : year < cutoffYear)
    if (isLegendary) result[index] = 'legendary'
    else result[index] = (person.sourceCount ?? 0) > 0 ? 'documented' : 'unsourced'
  }
  return result
}

/** Reliability of every person in the tree, by person id. Living persons are never legendary. */
export function classifyReliability(
  graph: TreeGraph,
  cutoffYear: number = DEFAULT_LEGEND_CUTOFF_YEAR
): ReadonlyMap<string, Reliability> {
  const byIndex = reliabilityArray(graph, cutoffYear)
  return new Map(graph.persons.map((person, index) => [person.id, byIndex[index]]))
}
