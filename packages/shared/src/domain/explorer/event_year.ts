import type { EstimatedYear } from '../genealogy/estimated_year.ts'
import { parseGedcomxDate } from '../genealogy/gedcomx_date.ts'
import type { LifeEvent } from '../genealogy/tree_graph.ts'

/** The year of one event; an estimate when somebody wrote "about". */
export function eventYear(event: LifeEvent | null): EstimatedYear | null {
  if (event === null || event.year === null) return null
  const formal = event.formal === null ? null : parseGedcomxDate(event.formal)
  return { year: event.year, isEstimate: formal?.approximate ?? false }
}
