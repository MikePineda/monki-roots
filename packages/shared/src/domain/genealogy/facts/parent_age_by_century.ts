import { centuryOf } from '../century.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { parentAgePairs } from './parent_age_pairs.ts'

/** With fewer births, one of them decides the average. */
const MIN_BIRTHS = 5

export interface ParentAgeByCenturyFact {
  kind: 'parent_age_by_century'
  /** Earliest first, so there is no tie to settle. */
  centuries: {
    /** Signed, of the child's birth. */
    century: number
    /** Not rounded. */
    averageAge: number
    /** Pairs of a parent and a child: a birth counts for the father and for the mother. */
    births: number
  }[]
}

/** How old ancestors were when their children were born, by century. */
export function parentAgeByCentury(
  graph: TreeGraph,
  viewerId: string
): ParentAgeByCenturyFact | null {
  const totals = new Map<number, { sum: number; births: number }>()
  const { ages, years } = parentAgePairs(graph, viewerId)
  for (const [at, year] of years.entries()) {
    const century = centuryOf(year)
    let total = totals.get(century)
    if (total === undefined) totals.set(century, (total = { sum: 0, births: 0 }))
    total.sum += ages[at]
    total.births++
  }
  const centuries = [...totals]
    .filter(([, { births }]) => births >= MIN_BIRTHS)
    .sort(([a], [b]) => a - b)
    .map(([century, { sum, births }]) => ({ century, averageAge: sum / births, births }))
  return centuries.length === 0 ? null : { kind: 'parent_age_by_century', centuries }
}
