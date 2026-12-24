import { ageAtDeath, parentAgeAtBirth, recordedYear } from '@monkiroots/shared'
import type { TreeGraph } from '@monkiroots/shared'

/** What can be counted of a person, always from recorded years and never from estimates. */
export const MEASURES = ['lifespan', 'children', 'age_at_first_child', 'age_at_last_child'] as const
export type Measure = (typeof MEASURES)[number]

/** `null` when the years cannot tell. */
export function measureOf(graph: TreeGraph, row: number, measure: Measure): number | null {
  switch (measure) {
    case 'lifespan':
      return ageAtDeath(graph.persons[row])
    case 'children':
      return graph.childrenOf.offsets[row + 1] - graph.childrenOf.offsets[row]
    case 'age_at_first_child':
      return edge(agesAtBirths(graph, row), Math.min)
    case 'age_at_last_child':
      return edge(agesAtBirths(graph, row), Math.max)
  }
}

/** The age of a person when each of their children with a year was born. */
export function agesAtBirths(graph: TreeGraph, row: number): number[] {
  const { offsets, values } = graph.childrenOf
  const parent = graph.persons[row]
  if (recordedYear(parent.birth) === null) return []
  return Array.from(values.subarray(offsets[row], offsets[row + 1]), (child) =>
    parentAgeAtBirth(parent, graph.persons[child])
  ).filter((age) => age !== null)
}

function edge(ages: number[], pick: (...ages: number[]) => number): number | null {
  return ages.length === 0 ? null : pick(...ages)
}
