import type { TreeGraph } from '../tree_graph.ts'
import { givenNameGroups } from './given_name_groups.ts'
import { LeadingCount } from './leading_count.ts'

export interface MostRepeatedGivenNameFact {
  kind: 'most_repeated_given_name'
  givenName: string
  /** Different ancestors with that name, two at least. */
  count: number
}

/**
 * The given name, whole, that most deceased ancestors share. Case and extra
 * spaces do not matter; among equals the first in alphabetical order.
 */
export function mostRepeatedGivenName(
  graph: TreeGraph,
  viewerId: string
): MostRepeatedGivenNameFact | null {
  const { names, counts } = givenNameGroups(graph, viewerId)
  const tidy = names.map((name) => name.trim().replace(/\s+/g, ' '))
  const keys = tidy.map((name) => name.toLowerCase())
  const totals = new LeadingCount()
  for (const [at, key] of keys.entries()) if (key !== '') totals.add(key, counts[at])
  if (totals.leader === null || totals.count < 2) return null
  // Written as whoever comes first among the ancestors, children before their parents.
  const givenName = tidy[keys.indexOf(totals.leader)]
  return { kind: 'most_repeated_given_name', givenName, count: totals.count }
}
