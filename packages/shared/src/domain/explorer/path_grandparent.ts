import type { GrandparentBranch } from '../genealogy/ancestor_paths.ts'
import type { Gender, TreeGraph } from '../genealogy/tree_graph.ts'

/** The grandparent a path climbs through. */
export interface PathGrandparent {
  branch: GrandparentBranch
  /** Empty when the server hides it. */
  givenName: string
  gender: Gender
}

/** From the graph positions of a path, viewer first; `null` for one that ends at a parent. */
export function pathGrandparent(
  { fatherOf, persons }: TreeGraph,
  [viewer, parent, grandparent]: readonly number[]
): PathGrandparent | null {
  if (grandparent === undefined) return null
  const isGrandfather = fatherOf[parent] === grandparent
  const branch =
    fatherOf[viewer] === parent
      ? isGrandfather
        ? 'fathersFather'
        : 'fathersMother'
      : isGrandfather
        ? 'mothersFather'
        : 'mothersMother'
  const { givenName, gender } = persons[grandparent]
  return { branch, givenName, gender }
}
