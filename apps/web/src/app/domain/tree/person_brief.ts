import type { EstimatedYear, Reliability } from '@monkiroots/shared'
import type { AnnotatedTree } from './annotated_tree'
import { eventYear } from './event_year'
import { personRef, type PersonRef } from './person_ref'

/** One row of a list: who, when, where and how far to trust it. */
export interface PersonBrief extends PersonRef {
  /** Known or estimated: show an estimate as "c. 1650". Always `null` for the living. */
  year: EstimatedYear | null
  /** Only years of their own; an estimate when somebody wrote "about". */
  birth: EstimatedYear | null
  death: EstimatedYear | null
  birthPlace: string | null
  reliability: Reliability
}

export function personBrief(tree: AnnotatedTree, row: number): PersonBrief {
  const person = tree.graph.persons[row]
  const placeId = person.birth?.placeId ?? null
  return {
    ...personRef(person),
    year: tree.yearOf(person),
    birth: eventYear(person.birth),
    death: eventYear(person.death),
    birthPlace: placeId === null ? null : (tree.graph.placesById.get(placeId)?.name ?? null),
    reliability: tree.reliability.get(person.id) ?? 'unsourced',
  }
}
