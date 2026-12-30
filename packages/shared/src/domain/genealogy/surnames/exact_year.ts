import { exactDate } from '../facts/exact_date.ts'
import { credibleEventYear } from '../recorded_credible_year.ts'
import type { TreeGraph } from '../tree_graph.ts'

/** A year nobody doubted, and what happened in it. */
export interface ExactYear {
  year: number
  event: 'birth' | 'death'
}

/** Of the birth, else of the death; `null` when both are missing, "about", only typed or not credible. */
export function exactYear(graph: TreeGraph, row: number): ExactYear | null {
  const { birth, death } = graph.persons[row]
  const born = credibleEventYear(graph, row, 'birth') === null ? null : exactDate(birth)
  if (born !== null) return { year: born.year, event: 'birth' }
  const died = credibleEventYear(graph, row, 'death') === null ? null : exactDate(death)
  return died === null ? null : { year: died.year, event: 'death' }
}
