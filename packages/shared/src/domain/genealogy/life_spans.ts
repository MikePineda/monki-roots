import { grandparentBranchArray } from './ancestor_paths.ts'
import type { GrandparentBranches } from './ancestor_paths.ts'
import { credibleYears } from './credible_years.ts'
import type { CredibleYears } from './credible_years.ts'
import { generationArrays } from './generations.ts'
import { compareText } from './ranked_counts.ts'
import { isRecorded, personIndex } from './tree_graph.ts'
import type { TreeGraph } from './tree_graph.ts'

export { ASSUMED_LIFE_YEARS } from './credible_years.ts'

/** The bar of one ancestor on a timeline. */
export interface LifeSpan extends LifeYears {
  /** Person id. */
  person: string
  /** The nearest one, 1 for a parent. */
  generation: number
  /** Every grandparent of the viewer they are reached through: `GRANDPARENT_BRANCH` bits. */
  branch: GrandparentBranches
}

export interface LifeSpanOptions {
  /** The last year of the timeline, usually the present one: this code has no clock. */
  untilYear: number
}

/** From when to when somebody lived. */
export interface LifeYears {
  /** Signed years, both included. */
  from: number
  /** `null` while living: not an estimate, there is no end yet. */
  to: number | null
  /** True when the tree has no such year that can be believed, and this one is worked out. */
  fromIsEstimate: boolean
  toIsEstimate: boolean
}

/**
 * The life of every ancestor of the viewer whom something places in time,
 * nearest generation first, then by first year and id.
 *
 * - The years are the credible ones (`credibleYears`): a date that cannot be true, or that
 *   is only a limit, is not taken for the year of an event.
 * - A recorded year is exact, also when its date says "about".
 * - With only one of the two, the other is `ASSUMED_LIFE_YEARS` away. So is the
 *   death when the recorded one comes before the birth.
 * - With neither, the life starts in the year estimated from the descendants.
 * - A living ancestor needs a recorded birth: nothing is estimated about them.
 * - An estimated death is never later than `untilYear`, and whoever would begin
 *   after it is left out.
 */
export function lifeSpans(
  graph: TreeGraph,
  viewerId: string,
  { untilYear }: LifeSpanOptions
): LifeSpan[] {
  const viewer = personIndex(graph, viewerId)
  const { ancestors, min } = generationArrays(graph, viewer)
  const branches = grandparentBranchArray(graph, ancestors)
  const credible = credibleYears(graph)
  const spans: LifeSpan[] = []
  for (const row of ancestors) {
    if (row === viewer || !isRecorded(graph, row)) continue
    const years = lifeYears(credible[row], untilYear)
    if (years === null) continue
    const { id } = graph.persons[row]
    spans.push({ person: id, generation: min[row], branch: branches[row], ...years })
  }
  return spans.sort(
    (a, b) => a.generation - b.generation || a.from - b.from || compareText(a.person, b.person)
  )
}

/** The rows of those who were alive at some point of that year, estimates included. */
export function aliveInYear(rows: readonly LifeSpan[], year: number): LifeSpan[] {
  if (year === 0) return []
  return rows.filter(({ from, to }) => from <= year && (to === null || year <= to))
}

/** The life of one person by the same rules, the viewer too; `null` when nothing places it. */
export function lifeYearsOf(
  graph: TreeGraph,
  personId: string,
  { untilYear }: LifeSpanOptions
): LifeYears | null {
  return lifeYears(credibleYears(graph)[personIndex(graph, personId)], untilYear)
}

function lifeYears(years: CredibleYears, untilYear: number): LifeYears | null {
  const { birth: from, birthIsEstimate, death, deathIsEstimate } = years
  if (from === null || from > untilYear) return null
  const to = death !== null && deathIsEstimate ? Math.min(death, untilYear) : death
  return { from, to, fromIsEstimate: birthIsEstimate, toIsEstimate: deathIsEstimate }
}
