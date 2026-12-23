import { ancestorsInOrder } from './ancestor_order.ts'
import { pathCountArray } from './ancestor_paths.ts'
import { generationLayers } from './generation_layers.ts'
import type { GenerationLayer } from './generation_layers.ts'
import { personIndex } from './tree_graph.ts'
import type { TreeGraph } from './tree_graph.ts'

export interface RepeatedAncestor {
  personId: string
  pathCount: bigint
}

export interface GenerationCollapse extends GenerationLayer {
  /** 2^generation. */
  possiblePositions: bigint
}

export interface PedigreeCollapse {
  /** Ancestors reached by more than one path, most paths first. */
  repeatedAncestors: RepeatedAncestor[]
  /** From the root (generation 0) up. */
  generations: GenerationCollapse[]
}

/** Ancestors reached by more than one path, most paths first, then by id. */
export function repeatedAncestorsOf(graph: TreeGraph, rootId: string): RepeatedAncestor[] {
  const ancestors = ancestorsInOrder(graph, personIndex(graph, rootId))
  const counts = pathCountArray(graph, ancestors)
  const repeatedAncestors: RepeatedAncestor[] = []
  for (const person of ancestors) {
    if (counts[person] < 2n) continue
    repeatedAncestors.push({ personId: graph.persons[person].id, pathCount: counts[person] })
  }
  return repeatedAncestors.sort((a, b) => {
    if (a.pathCount !== b.pathCount) return a.pathCount > b.pathCount ? -1 : 1
    return a.personId < b.personId ? -1 : 1
  })
}

export function pedigreeCollapse(graph: TreeGraph, rootId: string): PedigreeCollapse {
  return {
    repeatedAncestors: repeatedAncestorsOf(graph, rootId),
    generations: generationLayers(graph, personIndex(graph, rootId)).map((layer) => ({
      ...layer,
      possiblePositions: 1n << BigInt(layer.generation),
    })),
  }
}
