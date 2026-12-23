import { compareText } from '../ranked_counts.ts'
import { NO_PERSON } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'
import { hasSources } from './has_sources.ts'
import { parentAgePairs } from './parent_age_pairs.ts'
import type { ParentAgePairs } from './parent_age_pairs.ts'

/** An ancestor on the day one of their children was born. */
export interface ParentAge {
  parent: FactPerson
  child: FactPerson
  /** In whole years. One too many at most, when a date has no month or no day. */
  age: number
  /** Of the child's birth. */
  year: number
  /** Whether both of them have a source. */
  documented: boolean
}

/** Every pair of `parentAgePairs` in full. */
export function parentAges(graph: TreeGraph, viewerId: string): ParentAge[] {
  const pairs = parentAgePairs(graph, viewerId)
  return Array.from(pairs.ages, (_, at) => parentAgeAt(graph, pairs, at))
}

/**
 * The one with the lowest or the highest age, documented pairs first: a record is
 * a wrong date more often than not, so the others only count when there is no
 * documented one. Among equals the smallest id of the parent, then of the child.
 */
export function recordParentAge(
  graph: TreeGraph,
  viewerId: string,
  record: 'lowest' | 'highest'
): ParentAge | null {
  const { persons } = graph
  const pairs = parentAgePairs(graph, viewerId)
  const { parents, children, ages } = pairs
  const direction = record === 'highest' ? 1 : -1
  let best = NO_PERSON
  let isBestDocumented = false
  for (let at = 0; at < ages.length; at++) {
    const lead = best === NO_PERSON ? 1 : (ages[at] - ages[best]) * direction
    // Whether it is documented no longer matters, and asking is the slow part.
    if (lead < 0 && isBestDocumented) continue
    const documented = isDocumented(graph, pairs, at)
    if (documented !== isBestDocumented && best !== NO_PERSON) {
      if (!documented) continue
    } else if (lead < 0) {
      continue
    } else if (lead === 0) {
      const order =
        compareText(persons[parents[at]].id, persons[parents[best]].id) ||
        compareText(persons[children[at]].id, persons[children[best]].id)
      if (order >= 0) continue
    }
    best = at
    isBestDocumented = documented
  }
  return best === NO_PERSON ? null : parentAgeAt(graph, pairs, best)
}

function parentAgeAt(graph: TreeGraph, pairs: ParentAgePairs, at: number): ParentAge {
  return {
    parent: factPerson(graph.persons[pairs.parents[at]])!,
    child: factPerson(graph.persons[pairs.children[at]])!,
    age: pairs.ages[at],
    year: pairs.years[at],
    documented: isDocumented(graph, pairs, at),
  }
}

function isDocumented({ persons }: TreeGraph, { parents, children }: ParentAgePairs, at: number) {
  return hasSources(persons[parents[at]]) && hasSources(persons[children[at]])
}
