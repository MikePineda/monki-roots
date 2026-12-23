import { exactDate } from '../facts/exact_date.ts'
import type { Person } from '../tree_graph.ts'

/** A year nobody doubted, and what happened in it. */
export interface ExactYear {
  year: number
  event: 'birth' | 'death'
}

/** Of the birth, else of the death; `null` when both are missing, "about" or only typed. */
export function exactYear({ birth, death }: Person): ExactYear | null {
  const born = exactDate(birth)
  if (born !== null) return { year: born.year, event: 'birth' }
  const died = exactDate(death)
  return died === null ? null : { year: died.year, event: 'death' }
}
