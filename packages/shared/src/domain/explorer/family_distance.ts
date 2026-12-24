import { NO_PERSON } from '../genealogy/tree_graph.ts'
import type { TreeGraph } from '../genealogy/tree_graph.ts'

/**
 * Steps from one person to everybody else through parents, children and
 * partners, by graph position; -1 for persons no family tie reaches.
 */
export function familyDistances(graph: TreeGraph, from: number): Int32Array {
  const { fatherOf, motherOf, childrenOf, partnersOf } = graph
  const distances = new Int32Array(graph.persons.length).fill(-1)
  const queue = new Int32Array(graph.persons.length)
  let length = 0
  const reach = (person: number, distance: number) => {
    if (person === NO_PERSON || distances[person] !== -1) return
    distances[person] = distance
    queue[length++] = person
  }

  reach(from, 0)
  for (let next = 0; next < length; next++) {
    const person = queue[next]
    const distance = distances[person] + 1
    reach(fatherOf[person], distance)
    reach(motherOf[person], distance)
    for (const { offsets, values } of [childrenOf, partnersOf]) {
      for (let at = offsets[person]; at < offsets[person + 1]; at++) reach(values[at], distance)
    }
  }
  return distances
}
