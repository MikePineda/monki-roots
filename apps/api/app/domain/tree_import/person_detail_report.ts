import type { Person } from '@monkiroots/shared'
import type { DroppedFacts } from '#domain/tree_import/dropped_facts'

/** What an import tells of each person besides names and events. Counts only: safe to print. */
export interface PersonDetailReport {
  withTitle: number
  withOccupation: number
  withOtherNames: number
  droppedFacts: DroppedFacts
}

export function personDetailReport(
  persons: readonly Person[],
  droppedFacts: DroppedFacts
): PersonDetailReport {
  const having = (list: 'titles' | 'occupations' | 'otherNames') =>
    persons.filter((person) => (person[list]?.length ?? 0) > 0).length
  return {
    withTitle: having('titles'),
    withOccupation: having('occupations'),
    withOtherNames: having('otherNames'),
    droppedFacts,
  }
}
