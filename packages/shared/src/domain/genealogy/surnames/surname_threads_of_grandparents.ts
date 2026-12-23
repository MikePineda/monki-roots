import { grandparentsOf } from '../ancestor_paths.ts'
import type { GrandparentBranch } from '../ancestor_paths.ts'
import { NO_PERSON, personIndex } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { surnameThreadFrom } from './surname_thread.ts'
import type { SurnameThread } from './surname_thread.ts'

export interface GrandparentSurnameThread {
  /** `null` when the tree does not have that grandparent. */
  grandparentId: string | null
  /** Its first step is in generation 2. `null` also for a grandparent without a surname. */
  thread: SurnameThread | null
}

/** How far back the paternal surname of each grandparent goes. */
export function surnameThreadsOfGrandparents(
  graph: TreeGraph,
  viewerId: string
): Record<GrandparentBranch, GrandparentSurnameThread> {
  const grandparents = grandparentsOf(graph, personIndex(graph, viewerId))
  const threadOf = (row: number): GrandparentSurnameThread =>
    row === NO_PERSON
      ? { grandparentId: null, thread: null }
      : { grandparentId: graph.persons[row].id, thread: surnameThreadFrom(graph, row, 2) }
  return {
    fathersFather: threadOf(grandparents.fathersFather),
    fathersMother: threadOf(grandparents.fathersMother),
    mothersFather: threadOf(grandparents.mothersFather),
    mothersMother: threadOf(grandparents.mothersMother),
  }
}
