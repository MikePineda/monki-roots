import type { EstimatedYear } from '../genealogy/estimated_year.ts'
import { ASSUMED_LIFE_YEARS } from '../genealogy/life_spans.ts'
import { yearsBefore } from '../genealogy/lifespan.ts'
import type { Person, TreeGraph } from '../genealogy/tree_graph.ts'
import { credibleYearOf } from '../explorer/person_year.ts'

/**
 * The year in the middle of the recorded births of a step, never an average: there is no year 0
 * to average over. Without a recorded birth it is an estimate: the middle of the births worked
 * out from the recorded deaths, as long before them as on the timeline. The living count in
 * neither, and the dead without a date do not either: a year worked out from their children
 * would tell them from the living.
 */
export function typicalYear(graph: TreeGraph, persons: readonly Person[]): EstimatedYear | null {
  const dead = persons.filter(({ living }) => !living)
  const born = dead.flatMap((person) => credibleYearOf(graph, person, 'birth') ?? [])
  if (born.length > 0) return { year: middle(born), isEstimate: false }
  const died = dead.flatMap((person) => credibleYearOf(graph, person, 'death') ?? [])
  if (died.length === 0) return null
  return { year: yearsBefore(middle(died), ASSUMED_LIFE_YEARS), isEstimate: true }
}

/** Of two in the middle, the earlier. */
function middle(years: readonly number[]): number {
  return [...years].sort((a, b) => a - b)[Math.floor((years.length - 1) / 2)]
}
