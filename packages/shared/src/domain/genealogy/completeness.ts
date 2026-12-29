import { grandparentBranchArray } from './ancestor_paths.ts'
import type { GrandparentBranches } from './ancestor_paths.ts'
import { generationLayers } from './generation_layers.ts'
import { generationArrays } from './generations.ts'
import type { GenerationSpan } from './generations.ts'
import { isRecorded, NO_PERSON, personIndex } from './tree_graph.ts'
import type { TreeGraph } from './tree_graph.ts'

export interface GenerationCompleteness {
  generation: number
  /** Different known people in this generation. */
  knownAncestors: number
  /** 2^generation. */
  expectedAncestors: bigint
}

/** A person where the tree stops, on one side or on both. */
export interface TreeEnd {
  personId: string
  missing: 'father' | 'mother' | 'both'
  generation: GenerationSpan
  branches: GrandparentBranches
}

export interface Completeness {
  /** From the root (generation 0) up to the deepest known generation. */
  generations: GenerationCompleteness[]
  /** Nearest generation first, then by id. */
  ends: TreeEnd[]
}

export function completeness(graph: TreeGraph, rootId: string): Completeness {
  const root = personIndex(graph, rootId)
  const { ancestors, min, max } = generationArrays(graph, root)
  const branches = grandparentBranchArray(graph, ancestors)
  const ends: TreeEnd[] = []
  for (const person of ancestors) {
    // The tree stops at a record. Of whoever is none, nothing is missing.
    if (!isRecorded(graph, person)) continue
    const noFather = graph.fatherOf[person] === NO_PERSON
    const noMother = graph.motherOf[person] === NO_PERSON
    if (!noFather && !noMother) continue
    ends.push({
      personId: graph.persons[person].id,
      missing: noFather && noMother ? 'both' : noFather ? 'father' : 'mother',
      generation: { min: min[person], max: max[person] },
      branches: branches[person],
    })
  }
  ends.sort((a, b) => a.generation.min - b.generation.min || (a.personId < b.personId ? -1 : 1))
  return {
    generations: generationLayers(graph, root).map(({ generation, distinctPersons }) => ({
      generation,
      knownAncestors: distinctPersons,
      expectedAncestors: 1n << BigInt(generation),
    })),
    ends,
  }
}
