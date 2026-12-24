import type { EstimatedYear } from '../genealogy/estimated_year.ts'
import type { Reliability } from '../genealogy/reliability.ts'
import type { AnnotatedTree } from './annotated_tree.ts'
import { eventYear } from './event_year.ts'
import { personRef, type PersonRef } from './person_ref.ts'
import { writtenPlace, type WrittenPlace } from './written_place.ts'

/** One row of a list: who, when, where and how far to trust it. */
export interface PersonBrief extends PersonRef {
  /** Known or estimated: show an estimate as "c. 1650". Always `null` for the living. */
  year: EstimatedYear | null
  /** Only years of their own; an estimate when somebody wrote "about". */
  birth: EstimatedYear | null
  death: EstimatedYear | null
  birthPlace: WrittenPlace | null
  reliability: Reliability
}

export function personBrief(tree: AnnotatedTree, row: number): PersonBrief {
  const person = tree.graph.persons[row]
  return {
    ...personRef(person),
    year: tree.yearOf(person),
    birth: eventYear(person.birth),
    death: eventYear(person.death),
    birthPlace: writtenPlace(tree.graph, person.birth),
    reliability: tree.reliability.get(person.id) ?? 'unsourced',
  }
}
