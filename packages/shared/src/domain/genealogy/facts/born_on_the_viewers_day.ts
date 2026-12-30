import { personIndex } from '../tree_graph.ts'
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

export interface SharedBirthday {
  /** 1 to 12. */
  month: number
  day: number
  /** Ancestors a fact may name, by graph position: the one born first, then by id. */
  rows: number[]
}

/** `null` when the viewer's own day is unknown, or redacted because they are living. */
export function ancestorsBornOnTheDayOf(graph: TreeGraph, viewerId: string): SharedBirthday | null {
  const { persons } = graph
  const birthOf = exactBirths(graph)
  const own = birthOf(personIndex(graph, viewerId))
  if (own === null || own.month === null || own.day === null) return null
  const { month, day } = own
  const { nameable } = viewerAncestry(graph, viewerId)
  const rows: number[] = []
  for (const row of nameable) {
    const birth = birthOf(row)
    if (birth !== null && birth.month === month && birth.day === day) rows.push(row)
  }
  rows.sort(
    (a, b) => birthOf(a)!.year - birthOf(b)!.year || (persons[a].id < persons[b].id ? -1 : 1)
  )
  return { month, day, rows }
}

/** `null` too when no ancestor shares the day. */
export function bornOnTheViewersDay(
  graph: TreeGraph,
  viewerId: string
): BornOnTheViewersDayFact | null {
  const shared = ancestorsBornOnTheDayOf(graph, viewerId)
  if (shared === null || shared.rows.length === 0) return null
  const { month, day, rows } = shared
  return {
    kind: 'born_on_the_viewers_day',
    ...{ month, day, count: rows.length },
    person: factPerson(graph.persons[rows[0]])!,
    year: exactBirths(graph)(rows[0])!.year,
  }
}
