import { credibleYearOf } from '@monkiroots/shared'
import type { TreeGraph } from '@monkiroots/shared'
import { MEASURES, measureOf } from '#domain/tree_questions/person_measures'
import type { Measure } from '#domain/tree_questions/person_measures'

export const SORT_FIELDS = ['born', 'died', 'generation', 'name', ...MEASURES] as const
export type SortField = (typeof SORT_FIELDS)[number]
export type Direction = 'ascending' | 'descending'

/** Whoever has nothing to compare comes last either way. Among equals, by id. */
export function sortPeople(
  graph: TreeGraph,
  people: ReadonlyMap<number, number | null>,
  field: SortField,
  direction: Direction
): number[] {
  const sign = direction === 'ascending' ? 1 : -1
  const { persons } = graph
  const keyed = Array.from(people, ([row, generation]) => ({
    row,
    key: keyOf(graph, row, generation, field),
  }))
  keyed.sort((a, b) => {
    if (a.key === null || b.key === null) {
      if (a.key !== b.key) return a.key === null ? 1 : -1
    } else if (a.key !== b.key) return a.key < b.key ? -sign : sign
    return persons[a.row].id < persons[b.row].id ? -1 : 1
  })
  return keyed.map(({ row }) => row)
}

function keyOf(
  graph: TreeGraph,
  row: number,
  generation: number | null,
  field: SortField
): number | string | null {
  const person = graph.persons[row]
  const { displayName } = person
  switch (field) {
    case 'born':
      return credibleYearOf(graph, person, 'birth')
    case 'died':
      return credibleYearOf(graph, person, 'death')
    case 'generation':
      return generation
    case 'name':
      return displayName === '' ? null : displayName.toLowerCase()
    default:
      return measureOf(graph, row, field satisfies Measure)
  }
}
