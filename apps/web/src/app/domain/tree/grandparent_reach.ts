import {
  GRANDPARENT_BRANCH_NAMES,
  longestLines,
  personIndex,
  type Gender,
  type GrandparentBranch,
  type TreeGraph,
} from '@monkiroots/shared'

/** How far the tree goes through one grandparent. */
export interface GrandparentReach {
  branch: GrandparentBranch
  /** Empty when the server hides the names of living persons. */
  givenName: string
  gender: Gender
  /** Generations from the viewer to the end of the longest line. */
  generations: number
}

/** The known grandparents of the viewer, in their usual order. */
export function grandparentReach(graph: TreeGraph, viewerId: string): GrandparentReach[] {
  const { byGrandparent } = longestLines(graph, viewerId)
  return GRANDPARENT_BRANCH_NAMES.flatMap((branch) =>
    byGrandparent[branch].slice(0, 1).map(({ personIds, generations }) => {
      const { givenName, gender } = graph.persons[personIndex(graph, personIds[2])]
      return { branch, givenName: givenName.trim(), gender, generations }
    })
  )
}
