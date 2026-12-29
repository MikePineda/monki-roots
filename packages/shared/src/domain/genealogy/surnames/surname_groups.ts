import { grandparentBranchArray } from '../ancestor_paths.ts'
import { rememberLastViewer } from '../facts/last_viewer_memo.ts'
import { generationArrays } from '../generations.ts'
import { compareText, countOne, rankedCounts } from '../ranked_counts.ts'
import { isRecorded, personIndex } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { surnameOf } from './paternal_surname.ts'
import { paternalSurnames } from './paternal_surnames.ts'

/** The ancestors who carry one surname, by graph position. */
export interface SurnameGroup {
  readonly key: string
  readonly carriers: readonly number[]
  /** The nearest generation with one of them. */
  readonly nearestGeneration: number
}

export interface SurnameGroups {
  /** Most carriers first, then the nearest, then by key. */
  readonly groups: readonly SurnameGroup[]
  /** Every ancestor once, however many paths lead to them. The viewer is not one. */
  readonly ancestors: Int32Array
  /** Nearest generation and `GRANDPARENT_BRANCH` bits, by graph position. */
  readonly generationOf: Int32Array
  readonly branchesOf: Uint8Array
}

/** The viewer's ancestors by paternal surname: what the ranking, the search and the generations share. */
export const surnameGroups = rememberLastViewer((graph, viewerId): SurnameGroups => {
  const { ancestors, min } = generationArrays(graph, personIndex(graph, viewerId))
  const { keys } = paternalSurnames(graph)
  const byKey = new Map<string, { key: string; carriers: number[]; nearestGeneration: number }>()
  // The viewer comes first in the order. Whoever is no record carries no surname and is no ancestor to count.
  const others = ancestors.subarray(1).filter((row) => isRecorded(graph, row))
  for (const row of others) {
    const key = keys[row]
    if (key === null) continue
    const group = byKey.get(key)
    if (group === undefined) {
      byKey.set(key, { key, carriers: [row], nearestGeneration: min[row] })
    } else {
      group.carriers.push(row)
      group.nearestGeneration = Math.min(group.nearestGeneration, min[row])
    }
  }
  return {
    groups: [...byKey.values()].sort(
      (a, b) =>
        b.carriers.length - a.carriers.length ||
        a.nearestGeneration - b.nearestGeneration ||
        compareText(a.key, b.key)
    ),
    ancestors: others,
    generationOf: min,
    branchesOf: grandparentBranchArray(graph, ancestors),
  }
})

/** How these persons write their surname: the most frequent first, then in alphabetical order. */
export function spellingsOf(graph: TreeGraph, carriers: readonly number[]): string[] {
  const counts = new Map<string, number>()
  for (const row of carriers) countOne(counts, surnameOf(graph, row)!)
  return rankedCounts(counts).map(([spelling]) => spelling)
}
