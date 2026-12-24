import { foldName, NO_PERSON } from '@monkiroots/shared'
import type { TreeGraph } from '@monkiroots/shared'

/**
 * For each given name (folded, whole), the longest run of it from parent to child
 * among the persons asked about: graph positions, the oldest first. As in the facts
 * of the app, a living person breaks a run, and among equals the smallest ids win.
 */
export function longestNameRuns(
  graph: TreeGraph,
  rows: ReadonlySet<number>
): ReadonlyMap<string, number[]> {
  const { persons, fatherOf, motherOf, topologicalOrder } = graph
  const names = new Map<number, string>()
  for (const row of rows) {
    const { living, givenName } = persons[row]
    const name = living ? '' : foldName(givenName)
    if (name !== '') names.set(row, name)
  }
  /** Length of the longest run that starts at each person, and the child it goes on with. */
  const runs = new Map<number, { length: number; next: number }>()
  const longest = new Map<string, number>()
  // Children first: the run of a person is final when their turn comes.
  for (const row of topologicalOrder) {
    const name = names.get(row)
    if (name === undefined) continue
    const { length } = runs.get(row) ?? { length: 1 }
    const best = longest.get(name)
    const bestLength = best === undefined ? 0 : (runs.get(best)?.length ?? 1)
    if (length > bestLength || (length === bestLength && persons[row].id < persons[best!].id)) {
      longest.set(name, row)
    }
    for (const parent of [fatherOf[row], motherOf[row]]) {
      if (parent === NO_PERSON || names.get(parent) !== name) continue
      const known = runs.get(parent)
      const isBetter =
        known === undefined ||
        length + 1 > known.length ||
        (length + 1 === known.length && persons[row].id < persons[known.next].id)
      if (isBetter) runs.set(parent, { length: length + 1, next: row })
    }
  }
  return new Map(
    Array.from(longest, ([name, first]) => {
      const run = [first]
      for (let at = runs.get(first); at !== undefined; at = runs.get(at.next)) run.push(at.next)
      return [name, run]
    })
  )
}
