import { ancestorsInOrder } from './ancestor_order.ts'
import { pathCountArray } from './ancestor_paths.ts'
import { generationLayers } from './generation_layers.ts'
import type { GenerationLayer } from './generation_layers.ts'
import { NO_PERSON, personIndex } from './tree_graph.ts'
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

/** What the first of `repeatedAncestors` says, and how many of them there are. */
export interface MostRepeatedAncestor extends RepeatedAncestor {
  repeatedAncestors: number
}

/**
 * The same as `pedigreeCollapse` answers, in one pass that forgets each count
 * once both parents have it: in a collapsed tree they have thousands of digits.
 * Whoever has the `ancestorsInOrder` of the root at hand can pass them.
 */
export function mostRepeatedAncestor(
  graph: TreeGraph,
  rootId: string,
  ancestors: Int32Array = ancestorsInOrder(graph, personIndex(graph, rootId))
): MostRepeatedAncestor | null {
  const { persons, fatherOf, motherOf } = graph
  const root = personIndex(graph, rootId)
  const waiting = new Array<bigint>(persons.length).fill(0n)
  waiting[root] = 1n
  let repeatedAncestors = 0
  let most: RepeatedAncestor | null = null
  for (const person of ancestors) {
    const pathCount = waiting[person]
    waiting[person] = 0n
    const father = fatherOf[person]
    const mother = motherOf[person]
    if (father !== NO_PERSON) waiting[father] += pathCount
    if (mother !== NO_PERSON) waiting[mother] += pathCount
    if (pathCount < 2n) continue
    repeatedAncestors++
    if (most !== null && pathCount < most.pathCount) continue
    const { id } = persons[person]
    if (
      most === null ||
      pathCount > most.pathCount ||
      (pathCount === most.pathCount && id < most.personId)
    ) {
      most = { personId: id, pathCount }
    }
  }
  return most && { ...most, repeatedAncestors }
}

export function pedigreeCollapse(graph: TreeGraph, rootId: string): PedigreeCollapse {
  const root = personIndex(graph, rootId)
  const ancestors = ancestorsInOrder(graph, root)
  const counts = pathCountArray(graph, ancestors)
  const repeatedAncestors: RepeatedAncestor[] = []
  for (const person of ancestors) {
    if (counts[person] < 2n) continue
    repeatedAncestors.push({ personId: graph.persons[person].id, pathCount: counts[person] })
  }
  repeatedAncestors.sort((a, b) => {
    if (a.pathCount !== b.pathCount) return a.pathCount > b.pathCount ? -1 : 1
    return a.personId < b.personId ? -1 : 1
  })
  return {
    repeatedAncestors,
    generations: generationLayers(graph, root).map((layer) => ({
      ...layer,
      possiblePositions: 1n << BigInt(layer.generation),
    })),
  }
}
