import { centuryOf } from '../century.ts'
import { countOne } from '../ranked_counts.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { firstInOrder } from './first_in_order.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

export interface CenturyWithMostAncestorsFact {
  kind: 'century_with_most_ancestors'
  /** Signed. */
  century: number
  /** Ancestors born in it, two at least. */
  count: number
  /** Ancestors with a year of birth, in any century. */
  datedAncestors: number
}

/** By the recorded year of birth, never an estimated one. The earliest century among equals. */
export function centuryWithMostAncestors(
  graph: TreeGraph,
  viewerId: string
): CenturyWithMostAncestorsFact | null {
  const { deceased, birthYears } = viewerAncestry(graph, viewerId)
  const centuries = new Map<number, number>()
  let datedAncestors = 0
  for (const row of deceased) {
    const year = birthYears[row]
    if (Number.isNaN(year)) continue
    datedAncestors++
    countOne(centuries, centuryOf(year))
  }
  const most = firstInOrder(centuries, ([a, first], [b, second]) => second - first || a - b)
  if (most === null || most[1] < 2) return null
  const [century, count] = most
  return { kind: 'century_with_most_ancestors', century, count, datedAncestors }
}
