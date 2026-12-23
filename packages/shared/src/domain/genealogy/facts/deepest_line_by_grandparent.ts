import { GRANDPARENT_BRANCH_NAMES } from '../ancestor_paths.ts'
import type { GrandparentBranch } from '../ancestor_paths.ts'
import { longestLines } from '../longest_lines.ts'
import { personIndex } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'

export interface DeepestLineByGrandparentFact {
  kind: 'deepest_line_by_grandparent'
  branch: GrandparentBranch
  /** `null` when that grandparent is living or has no name. */
  grandparent: FactPerson | null
  /** Generations from the viewer to the end of the line. */
  generations: number
}

/** The grandparent the tree goes farthest through; `null` when two of them tie. */
export function deepestLineByGrandparent(
  graph: TreeGraph,
  viewerId: string
): DeepestLineByGrandparentFact | null {
  const { byGrandparent } = longestLines(graph, viewerId)
  const lines = GRANDPARENT_BRANCH_NAMES.flatMap((branch) =>
    byGrandparent[branch].slice(0, 1).map(({ generations, personIds }) => ({
      branch,
      generations,
      grandparentId: personIds[2],
    }))
  ).sort((a, b) => b.generations - a.generations)
  if (lines.length === 0 || lines[0].generations === lines[1]?.generations) return null
  const [{ branch, generations, grandparentId }] = lines
  return {
    kind: 'deepest_line_by_grandparent',
    branch,
    grandparent: factPerson(graph.persons[personIndex(graph, grandparentId)]),
    generations,
  }
}
