import { isRecorded, NO_PERSON, personIndex, type TreeGraph } from '@monkiroots/shared'

/** The generations a family can still name. The last one has 4,096 places. */
export const GENERATIONS_COUNTED = 12

/** "Known N of 2^g". */
export interface KnownGeneration {
  /** 1 for the parents. */
  generation: number
  /** Places with a known person: somebody reached by two paths fills two. */
  known: number
  expected: number
}

/** Every generation from the parents up, also those where nobody is known. */
export function knownGenerations(graph: TreeGraph, viewerId: string): KnownGeneration[] {
  /** How many places of the generation each person fills. */
  let layer = new Map([[personIndex(graph, viewerId), 1]])
  return Array.from({ length: GENERATIONS_COUNTED }, (_, at) => {
    const above = new Map<number, number>()
    for (const [person, places] of layer) {
      for (const parent of [graph.fatherOf[person], graph.motherOf[person]]) {
        if (parent !== NO_PERSON) above.set(parent, (above.get(parent) ?? 0) + places)
      }
    }
    layer = above
    // Whoever is no record fills no place: the generations beyond them are counted through them.
    const known = [...above]
      .filter(([person]) => isRecorded(graph, person))
      .reduce((sum, [, places]) => sum + places, 0)
    return { generation: at + 1, known, expected: 2 ** (at + 1) }
  })
}
