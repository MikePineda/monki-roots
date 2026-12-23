import type { TreeData } from '../domain/genealogy/tree_graph.ts'
import { smallTree } from './small_tree.ts'
import type { SmallTreePerson } from './small_tree.ts'

/**
 * Everybody's parents are the next two persons, `n0` being the root: a tree in
 * which the paths to the last person grow with every step.
 */
export function collapsedChain(
  count: number,
  describe: (position: number) => SmallTreePerson = () => ({})
): TreeData {
  return smallTree(
    Object.fromEntries(
      Array.from({ length: count }, (_, n) => [
        `n${n}`,
        {
          ...describe(n),
          ...(n + 1 < count && { father: `n${n + 1}` }),
          ...(n + 2 < count && { mother: `n${n + 2}` }),
        },
      ])
    )
  )
}
