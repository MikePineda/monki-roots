import type { GrandparentBranch } from '../genealogy/ancestor_paths.ts'
import { NO_PERSON } from '../genealogy/tree_graph.ts'
import type { TreeGraph } from '../genealogy/tree_graph.ts'
import type { SpanningTree } from './spanning_tree.ts'
import type { JourneyFilter } from './journey_filter.ts'

/**
 * Who counts, 1 or 0 for each star of the spanning tree. Nobody changes generation: whoever is
 * nearer by another path stays at that nearer step. `null` when the filter leaves nobody to
 * follow, because an address can ask for anything.
 */
export function journeyMembers(
  graph: TreeGraph,
  stars: SpanningTree,
  countries: readonly (string | null)[],
  { branch, follow }: JourneyFilter
): Uint8Array | null {
  const through = branch === null ? everybody(stars) : throughGrandparent(graph, stars, branch)
  if (through === null || follow === null) return through
  const { rows, generations } = stars
  const followed = [...rows.keys()].filter(
    (star) =>
      through[star] === 1 &&
      generations[star] === follow.from &&
      countries[star] === follow.countryCode
  )
  if (follow.from < 1 || followed.length === 0) return null
  const reached = withAncestors(
    graph,
    followed.map((star) => rows[star])
  )
  const isFollowed = new Set(followed)
  return through.map((isIn, star) => {
    if (generations[star] < follow.from) return isIn
    if (generations[star] === follow.from) return isFollowed.has(star) ? 1 : 0
    return isIn === 1 ? reached[rows[star]] : 0
  })
}

function everybody({ rows }: SpanningTree): Uint8Array {
  return new Uint8Array(rows.length).fill(1)
}

/** The grandparent, everybody above, and the two steps that lead there. */
function throughGrandparent(
  { fatherOf, motherOf, ...graph }: TreeGraph,
  { rows }: SpanningTree,
  branch: GrandparentBranch
): Uint8Array | null {
  const parentOf = branch.startsWith('fathers') ? fatherOf : motherOf
  const parent = parentOf[rows[0]]
  if (parent === NO_PERSON) return null
  const grandparent = (branch.endsWith('Father') ? fatherOf : motherOf)[parent]
  if (grandparent === NO_PERSON) return null
  const reached = withAncestors({ ...graph, fatherOf, motherOf }, [grandparent])
  return Uint8Array.from(rows, (row) => (row === rows[0] || row === parent ? 1 : reached[row]))
}

/** By graph position: these persons and all their ancestors. */
function withAncestors(
  {
    fatherOf,
    motherOf,
    topologicalOrder,
  }: Pick<TreeGraph, 'fatherOf' | 'motherOf' | 'topologicalOrder'>,
  from: readonly number[]
): Uint8Array {
  const reached = new Uint8Array(fatherOf.length)
  for (const row of from) reached[row] = 1
  // Children before their parents: one pass reaches the top.
  for (const row of topologicalOrder) {
    if (reached[row] === 0) continue
    if (fatherOf[row] !== NO_PERSON) reached[fatherOf[row]] = 1
    if (motherOf[row] !== NO_PERSON) reached[motherOf[row]] = 1
  }
  return reached
}
