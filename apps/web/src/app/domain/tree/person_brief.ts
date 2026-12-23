import type { EstimatedYear, Reliability } from '@monkiroots/shared'
import type { AnnotatedTree } from './annotated_tree'
import { personRef, type PersonRef } from './person_ref'

/** One row of a list: who, when, where and how far to trust it. */
export interface PersonBrief extends PersonRef {
  /** Known or estimated: show an estimate as "c. 1650". */
  year: EstimatedYear | null
  birthPlace: string | null
  reliability: Reliability
}

export function personBrief(tree: AnnotatedTree, row: number): PersonBrief {
  const person = tree.graph.persons[row]
  const placeId = person.birth?.placeId ?? null
  return {
    ...personRef(person),
    year: tree.years.get(person.id) ?? null,
    birthPlace: placeId === null ? null : (tree.graph.placesById.get(placeId)?.name ?? null),
    reliability: tree.reliability.get(person.id) ?? 'unsourced',
  }
}
