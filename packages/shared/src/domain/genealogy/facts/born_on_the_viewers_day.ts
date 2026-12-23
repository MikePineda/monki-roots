import { compareText } from '../ranked_counts.ts'
import { personIndex } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { deceasedAncestors } from './deceased_ancestors.ts'
import { exactDate } from './exact_date.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'
import { firstInOrder } from './first_in_order.ts'

export interface BornOnTheViewersDayFact {
  kind: 'born_on_the_viewers_day'
  /** 1 to 12. */
  month: number
  day: number
  /** How many ancestors share the day. */
  count: number
  /** The one born first; the smallest id among equals. */
  person: FactPerson
  year: number
}

/** `null` too when the viewer's own day is unknown, or redacted because they are living. */
export function bornOnTheViewersDay(
  graph: TreeGraph,
  viewerId: string
): BornOnTheViewersDayFact | null {
  const { persons } = graph
  const own = exactDate(persons[personIndex(graph, viewerId)].birth)
  if (own === null || own.month === null || own.day === null) return null
  const { month, day } = own
  const sharing: { person: FactPerson; year: number }[] = []
  for (const row of deceasedAncestors(graph, viewerId)) {
    const person = factPerson(persons[row])
    const birth = exactDate(persons[row].birth)
    if (person === null || birth?.month !== month || birth.day !== day) continue
    sharing.push({ person, year: birth.year })
  }
  const first = firstInOrder(
    sharing,
    (a, b) => a.year - b.year || compareText(a.person.id, b.person.id)
  )
  return first && { kind: 'born_on_the_viewers_day', month, day, count: sharing.length, ...first }
}
