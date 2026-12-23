import { NO_PERSON, personIndex } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { exactBirths } from './exact_births.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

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
  const birthOf = exactBirths(graph)
  const own = birthOf(personIndex(graph, viewerId))
  if (own === null || own.month === null || own.day === null) return null
  const { month, day } = own
  let count = 0
  let first = NO_PERSON
  let year = 0
  const { nameable } = viewerAncestry(graph, viewerId)
  for (const row of nameable) {
    const birth = birthOf(row)
    if (birth === null || birth.month !== month || birth.day !== day) continue
    count++
    const isFirst =
      first === NO_PERSON ||
      birth.year < year ||
      (birth.year === year && persons[row].id < persons[first].id)
    if (isFirst) [first, year] = [row, birth.year]
  }
  if (first === NO_PERSON) return null
  const person = factPerson(persons[first])!
  return { kind: 'born_on_the_viewers_day', month, day, count, person, year }
}
