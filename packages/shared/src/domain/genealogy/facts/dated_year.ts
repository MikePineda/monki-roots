import { dateLimit } from '../date_limit.ts'
import type { EstimatedYear } from '../estimated_year.ts'
import { parseGedcomxDate } from '../gedcomx_date.ts'
import { credibleEventYear } from '../recorded_credible_year.ts'
import type { TreeGraph } from '../tree_graph.ts'

/**
 * The year that places a person in time, birth before death, from a date of
 * their own that can be true. It is an estimate when whoever wrote the date said "about", or only a limit.
 * Never worked out from the descendants, unlike `estimatedYear`.
 */
export function datedYear(graph: TreeGraph, row: number): EstimatedYear | null {
  for (const event of ['birth', 'death'] as const) {
    const year = credibleEventYear(graph, row, event)
    if (year === null) continue
    const written = graph.persons[row][event]!.formal
    const formal = written === null ? null : parseGedcomxDate(written)
    return {
      year,
      isEstimate: (formal?.approximate ?? false) || dateLimit(graph.persons[row][event]!) !== null,
    }
  }
  return null
}
