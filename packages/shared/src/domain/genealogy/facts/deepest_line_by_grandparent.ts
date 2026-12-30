import { GRANDPARENT_BRANCH_NAMES, grandparentsOf } from '../ancestor_paths.ts'
import type { GrandparentBranch } from '../ancestor_paths.ts'
import { NO_PERSON } from '../tree_graph.ts'
import type { Gender, TreeGraph } from '../tree_graph.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

export interface DeepestLineByGrandparentFact {
  kind: 'deepest_line_by_grandparent'
  branch: GrandparentBranch
  /** `null` when that grandparent is living or has no name. */
  grandparent: FactPerson | null
  /** Told of the living too: it picks the word for them. */
  grandparentGender: Gender
  /** Generations from the viewer to the end of the line. */
  generations: number
}

/** The grandparent the tree goes farthest through; `null` when two of them tie. */
export function deepestLineByGrandparent(
  graph: TreeGraph,
  viewerId: string
): DeepestLineByGrandparentFact | null {
  const { viewer, everybody } = viewerAncestry(graph, viewerId)
  const grandparents = grandparentsOf(graph, viewer)
  const above = generationsAbove(graph, everybody)
  const lines = GRANDPARENT_BRANCH_NAMES.filter((branch) => grandparents[branch] !== NO_PERSON)
    .map((branch) => ({ branch, generations: 2 + above[grandparents[branch]] }))
    .sort((a, b) => b.generations - a.generations)
  if (lines.length === 0 || lines[0].generations === lines[1]?.generations) return null
  const [{ branch, generations }] = lines
  const grandparent = graph.persons[grandparents[branch]]
  return {
    kind: 'deepest_line_by_grandparent',
    branch,
    grandparent: factPerson(grandparent),
    grandparentGender: grandparent.gender,
    generations,
  }
}

/** Generations from each person to the farthest ancestor, by graph position. */
function generationsAbove(graph: TreeGraph, childrenFirst: Int32Array): Int32Array {
  const { fatherOf, motherOf } = graph
  const above = new Int32Array(graph.persons.length)
  // From the top down: both parents are final when the turn of the child comes.
  for (let at = childrenFirst.length - 1; at >= 0; at--) {
    const row = childrenFirst[at]
    const father = fatherOf[row]
    const mother = motherOf[row]
    const throughFather = father === NO_PERSON ? 0 : above[father] + 1
    const throughMother = mother === NO_PERSON ? 0 : above[mother] + 1
    above[row] = Math.max(throughFather, throughMother)
  }
  return above
}
