import { centuryOf } from '../century'

/** What the ruler shows beside one person. */
export interface RulerRow {
  /** Its shade; `null` while nobody on the line has a year. */
  century: number | null
  /** True where the line enters the century: the only row that names it. */
  starts: boolean
}

/**
 * The century ruler counts rows, not years. Going back in time, each century
 * is marked once, at its first person. A person without a year, or with one
 * later than their child's, stays in the century the line had reached.
 */
export function centuryRuler(years: readonly (number | null)[]): RulerRow[] {
  const firstYear = years.find((year) => year !== null)
  const before = firstYear === undefined || firstYear === null ? null : centuryOf(firstYear)
  let reached: number | null = null
  return years.map((year) => {
    const century = year === null ? null : centuryOf(year)
    const starts = century !== null && (reached === null || century < reached)
    if (starts) reached = century
    return { century: reached ?? before, starts }
  })
}
