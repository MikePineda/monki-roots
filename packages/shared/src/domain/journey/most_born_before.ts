import type { Person } from '../genealogy/tree_graph.ts'
import { recordedYear } from '../explorer/person_year.ts'

/**
 * Whether more than half of those with a recorded year were born before another year, without
 * doubt: whoever died before it was born before it too, and a later death tells nothing, so it
 * counts against. The living and those without a date are in neither number.
 */
export function mostBornBefore(persons: readonly Person[], year: number): boolean {
  const years = persons.flatMap(({ living, birth, death }) =>
    living ? [] : (recordedYear(birth) ?? recordedYear(death) ?? [])
  )
  return years.filter((known) => known < year).length * 2 > years.length
}
