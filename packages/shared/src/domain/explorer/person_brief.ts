import { dateLimit } from '../genealogy/date_limit.ts'
import type { EstimatedYear } from '../genealogy/estimated_year.ts'
import type { Person, TreeGraph } from '../genealogy/tree_graph.ts'
import type { Reliability } from '../genealogy/reliability.ts'
import type { AnnotatedTree } from './annotated_tree.ts'
import { eventYear } from './event_year.ts'
import { credibleYearOf } from './person_year.ts'
import { personRef, type PersonRef } from './person_ref.ts'
import { writtenPlace, type WrittenPlace } from './written_place.ts'

/** One row of a list: who, when, where and how far to trust it. */
export interface PersonBrief extends PersonRef {
  /** Known or estimated: show an estimate as "c. 1650". Always `null` for the living. */
  year: EstimatedYear | null
  /**
   * Only years of their own that can be true; an estimate when somebody wrote "about" or "before". What
   * was written stays on the page of the person (`lifeEventView`).
   */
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
    birth: credibleEvent(tree.graph, person, 'birth'),
    death: credibleEvent(tree.graph, person, 'death'),
    birthPlace: writtenPlace(tree.graph, person.birth),
    reliability: tree.reliability.get(person.id) ?? 'unsourced',
  }
}

function credibleEvent(graph: TreeGraph, person: Person, event: 'birth' | 'death') {
  if (credibleYearOf(graph, person, event) === null) return null
  const dated = eventYear(person[event])
  // A limit is told only when nothing else places them, and never as the year itself.
  return dated && { ...dated, isEstimate: dated.isEstimate || dateLimit(person[event]!) !== null }
}
