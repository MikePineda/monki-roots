import { grandparentBranchArray } from './ancestor_paths.ts'
import type { GrandparentBranches } from './ancestor_paths.ts'
import { estimatedYearArray } from './estimated_year.ts'
import { generationArrays } from './generations.ts'
import { yearsAfter, yearsBefore } from './lifespan.ts'
import { compareText } from './ranked_counts.ts'
import { isRecorded, personIndex } from './tree_graph.ts'
import type { Person, TreeGraph } from './tree_graph.ts'

/** Years between a known birth and an unknown death, or the other way round. */
export const ASSUMED_LIFE_YEARS = 60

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

interface LifeYears {
  /** Signed years, both included. */
  from: number
  /** `null` while living: not an estimate, there is no end yet. */
  to: number | null
  /** True when the tree has no such year and this one is worked out. */
  fromIsEstimate: boolean
  toIsEstimate: boolean
}

/**
 * The life of every ancestor of the viewer whom something places in time,
 * nearest generation first, then by first year and id.
 *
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
  const estimates = estimatedYearArray(graph)
  const spans: LifeSpan[] = []
  for (const row of ancestors) {
    if (row === viewer || !isRecorded(graph, row)) continue
    const years = lifeYears(graph.persons[row], estimates[row])
    if (years === null || years.from > untilYear) continue
    if (years.toIsEstimate && years.to !== null) years.to = Math.min(years.to, untilYear)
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

function lifeYears(person: Person, estimate: number | null): LifeYears | null {
  const birth = person.birth?.year ?? null
  const death = person.death?.year ?? null
  if (person.living) {
    if (birth === null) return null
    return { from: birth, to: null, fromIsEstimate: false, toIsEstimate: false }
  }
  if (birth !== null && death !== null && birth <= death) {
    return { from: birth, to: death, fromIsEstimate: false, toIsEstimate: false }
  }
  if (birth === null && death !== null) {
    const from = yearsBefore(death, ASSUMED_LIFE_YEARS)
    return { from, to: death, fromIsEstimate: true, toIsEstimate: false }
  }
  const from = birth ?? estimate
  if (from === null) return null
  const to = yearsAfter(from, ASSUMED_LIFE_YEARS)
  return { from, to, fromIsEstimate: birth === null, toIsEstimate: true }
}
