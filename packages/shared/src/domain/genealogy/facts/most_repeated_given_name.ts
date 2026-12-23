import { ancestorsInOrder } from '../ancestor_order.ts'
import { personIndex } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'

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
  const viewer = personIndex(graph, viewerId)
  const names = new Map<string, { givenName: string; count: number }>()
  for (const row of ancestorsInOrder(graph, viewer)) {
    const person = graph.persons[row]
    const givenName = person.givenName.trim().replace(/\s+/g, ' ')
    if (row === viewer || person.living || givenName === '') continue
    const key = givenName.toLowerCase()
    const known = names.get(key)
    if (known) known.count++
    else names.set(key, { givenName, count: 1 })
  }

  let winner: [string, { givenName: string; count: number }] | null = null
  for (const entry of names) {
    const [key, { count }] = entry
    if (count < 2) continue
    if (
      winner === null ||
      count > winner[1].count ||
      (count === winner[1].count && key < winner[0])
    ) {
      winner = entry
    }
  }
  return winner && { kind: 'most_repeated_given_name', ...winner[1] }
}
