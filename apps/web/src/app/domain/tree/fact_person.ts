import type { TreeFact } from '@monkiroots/shared'

/** The person a fact names, if any. */
export function factPerson(fact: TreeFact): { id: string; name: string } | null {
  if (fact.kind === 'most_repeated_given_name') return null
  return fact.kind === 'deepest_line_by_grandparent' ? fact.grandparent : fact.person
}
