import type { EstimatedYear } from '../estimated_year.ts'
import { parseGedcomxDate } from '../gedcomx_date.ts'
import type { Person } from '../tree_graph.ts'

/**
 * The year that places a person in time, birth before death, from a date of
 * their own. It is an estimate when whoever wrote the date said "about".
 * Never worked out from the descendants, unlike `estimatedYear`.
 */
export function datedYear({ birth, death }: Person): EstimatedYear | null {
  for (const event of [birth, death]) {
    if (event === null || event.year === null) continue
    const formal = event.formal === null ? null : parseGedcomxDate(event.formal)
    return { year: event.year, isEstimate: formal?.approximate ?? false }
  }
  return null
}
