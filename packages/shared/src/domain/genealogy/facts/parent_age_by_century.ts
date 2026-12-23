import { centuryOf } from '../century.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { parentAges } from './parent_ages.ts'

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
  const totals = new Map<number, { years: number; births: number }>()
  for (const { age, year } of parentAges(graph, viewerId)) {
    const century = centuryOf(year)
    const total = totals.get(century) ?? { years: 0, births: 0 }
    totals.set(century, { years: total.years + age, births: total.births + 1 })
  }
  const centuries = [...totals]
    .filter(([, { births }]) => births >= MIN_BIRTHS)
    .sort(([a], [b]) => a - b)
    .map(([century, { years, births }]) => ({ century, averageAge: years / births, births }))
  return centuries.length === 0 ? null : { kind: 'parent_age_by_century', centuries }
}
