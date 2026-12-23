import { yearsBetween } from '../lifespan.ts'
import { NO_PERSON } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'
import { hasSources } from './has_sources.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

/** In years. A tree has far more wrong dates than persons who lived longer. */
const LONGEST_PLAUSIBLE_LIFE = 110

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
  const { nameable, birthYears, deathYears } = viewerAncestry(graph, viewerId)
  let longest = NO_PERSON
  let longestAge = 0
  let isLongestDocumented = false
  for (const row of nameable) {
    const age = yearsBetween(birthYears[row], deathYears[row])
    // Also false when a year is missing, which makes the age `NaN`.
    if (!(age > 0 && age <= LONGEST_PLAUSIBLE_LIFE)) continue
    const documented = hasSources(persons[row])
    if (
      longest === NO_PERSON ||
      (documented !== isLongestDocumented
        ? documented
        : age > longestAge || (age === longestAge && persons[row].id < persons[longest].id))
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
