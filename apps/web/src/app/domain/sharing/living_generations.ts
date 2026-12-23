import { NO_PERSON, personIndex, type TreeGraph } from '@monkiroots/shared'

/** Generations, up to the `last` one, where an ancestor is alive. */
export function livingGenerations(graph: TreeGraph, viewerId: string, last: number): number[] {
  const found: number[] = []
  let current = new Set([personIndex(graph, viewerId)])
  for (let generation = 1; generation <= last; generation++) {
    const above = new Set<number>()
    for (const row of current) {
      for (const parent of [graph.fatherOf[row], graph.motherOf[row]]) {
        if (parent !== NO_PERSON) above.add(parent)
      }
    }
    if ([...above].some((row) => graph.persons[row].living)) found.push(generation)
    current = above
  }
  return found
}
