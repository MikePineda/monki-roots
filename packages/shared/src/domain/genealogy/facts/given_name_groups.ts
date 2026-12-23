import { rememberLastViewer } from './last_viewer_memo.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

/** Different spellings are different names here; each fact decides which ones are the same. */
export interface GivenNameGroups {
  /** Every different given name of a deceased ancestor, as written; children's names first. */
  readonly names: readonly string[]
  /** How many ancestors have each. */
  readonly counts: readonly number[]
  /** By graph position, for deceased ancestors only: where their name is in `names`; -1 for others. */
  readonly nameOf: Int32Array
}

/** A tree repeats its names, so that comparing them is far less work by group than by person. */
export const givenNameGroups = rememberLastViewer((graph, viewerId): GivenNameGroups => {
  const { deceased } = viewerAncestry(graph, viewerId)
  const positions = new Map<string, number>()
  const counts: number[] = []
  const nameOf = new Int32Array(graph.persons.length).fill(-1)
  for (const row of deceased) {
    const name = graph.persons[row].givenName
    let position = positions.get(name)
    if (position === undefined) {
      position = counts.push(0) - 1
      positions.set(name, position)
    }
    counts[position]++
    nameOf[row] = position
  }
  return { names: [...positions.keys()], counts, nameOf }
})
