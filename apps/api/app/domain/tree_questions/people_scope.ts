import type { ExploredTree } from '#domain/tree_questions/explored_tree'
import { isWithin } from '#domain/tree_questions/number_range'
import type { NumberRange } from '#domain/tree_questions/number_range'

/** Whom a question is about. */
export type PeopleScope = { kind: 'all' } | { kind: 'ancestors' | 'descendants'; of: string }

/** Graph positions with their generation from the person of the scope, who is left out. */
export function peopleInScope(
  explored: ExploredTree,
  scope: PeopleScope
): ReadonlyMap<number, number | null> {
  if (scope.kind === 'all') {
    return new Map(explored.graph.persons.map((_, row) => [row, null]))
  }
  const generations = new Map(
    scope.kind === 'ancestors'
      ? explored.seenFrom(scope.of).generationsUp
      : explored.descendantsOf(scope.of)
  )
  generations.delete(explored.rowOf(scope.of))
  return generations
}

/** Those whose generation is within the range; everybody without one. */
export function withinGenerations(
  people: ReadonlyMap<number, number | null>,
  range: NumberRange | undefined
): ReadonlyMap<number, number | null> {
  if (range === undefined) return people
  return new Map([...people].filter(([, generation]) => isWithin(generation, range)))
}
