import type { PersonBrief } from './person_brief.ts'

/**
 * By year, then by id. Whoever has no year, as the living never do, comes last
 * and keeps the order of the source: any other one would say something.
 */
export function eldestFirst(a: PersonBrief, b: PersonBrief): number {
  if (a.year === null || b.year === null) return Number(a.year === null) - Number(b.year === null)
  return a.year.year - b.year.year || (a.id < b.id ? -1 : 1)
}
