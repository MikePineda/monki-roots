import type { TreeGraph } from '../tree_graph.ts'
import { surnameGroups } from './surname_groups.ts'

/**
 * For each generation, how many ancestors carry a surname that nobody else in that
 * same generation does. The first number is of the parents; as long as
 * `surnamesByGeneration`, and by the same count of each ancestor once.
 */
export function unsharedSurnames(graph: TreeGraph, viewerId: string): number[] {
  const { groups, ancestors, generationOf } = surnameGroups(graph, viewerId)
  let last = 0
  for (const row of ancestors) last = Math.max(last, generationOf[row])
  const unshared = new Array<number>(last).fill(0)
  for (const { carriers } of groups) {
    const inGeneration = new Map<number, number>()
    for (const row of carriers) {
      inGeneration.set(generationOf[row], (inGeneration.get(generationOf[row]) ?? 0) + 1)
    }
    for (const [generation, count] of inGeneration) if (count === 1) unshared[generation - 1]++
  }
  return unshared
}
