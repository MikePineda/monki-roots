import type { Person } from '../tree_graph.ts'

/** Whether somebody attached a source to the person. Not counted is not known, so no. */
export function hasSources({ sourceCount }: Person): boolean {
  return sourceCount !== null && sourceCount > 0
}
