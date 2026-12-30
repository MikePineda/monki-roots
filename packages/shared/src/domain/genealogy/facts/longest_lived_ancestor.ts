import { ageAtDeath } from '../lifespan.ts'
import { NO_PERSON } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'
import { hasSources } from './has_sources.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

export interface LongestLivedAncestorFact {
  kind: 'longest_lived_ancestor'
  person: FactPerson
  /** From the years alone, so it can be one too many. */
  age: number
  /**
   * Whether the person has a source. If not, nobody with one could be measured.
   * Always there; optional only for readers written before it.
   */
  documented?: boolean
}

/**
 * The ancestor who reached the greatest age, among those with a source when there
 * are any: the longest lives of a tree are mostly wrong dates. The smallest id
 * wins among equals. A life longer than `LONGEST_PLAUSIBLE_LIFE` is a wrong date or a legend.
 */
export function longestLivedAncestor(
  graph: TreeGraph,
  viewerId: string
): LongestLivedAncestorFact | null {
  const { persons } = graph
  const { nameable } = viewerAncestry(graph, viewerId)
  let longest = NO_PERSON
  let longestAge = 0
  let isLongestDocumented = false
  for (const row of nameable) {
    const documented = hasSources(persons[row])
    // Most have no source, and their age no longer matters.
    if (isLongestDocumented && !documented) continue
    const age = ageAtDeath(persons[row])
    if (age === null || age === 0) continue
    if (
      longest === NO_PERSON ||
      documented !== isLongestDocumented ||
      age > longestAge ||
      (age === longestAge && persons[row].id < persons[longest].id)
    ) {
      longest = row
      longestAge = age
      isLongestDocumented = documented
    }
  }
  if (longest === NO_PERSON) return null
  return {
    kind: 'longest_lived_ancestor',
    person: factPerson(persons[longest])!,
    age: longestAge,
    documented: isLongestDocumented,
  }
}
