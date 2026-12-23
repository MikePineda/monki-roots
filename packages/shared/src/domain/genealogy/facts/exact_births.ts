import type { DatePoint } from '../gedcomx_date.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { exactDate } from './exact_date.ts'

const known = new WeakMap<TreeGraph, (DatePoint | null | undefined)[]>()

/**
 * The exact date of birth of a person, by graph position. Each one is read once:
 * most persons are asked for as a parent, and by both of their own.
 */
export function exactBirths(graph: TreeGraph): (row: number) => DatePoint | null {
  const births = known.get(graph) ?? new Array<undefined>(graph.persons.length).fill(undefined)
  known.set(graph, births)
  return (row) => {
    const birth = births[row]
    return birth === undefined ? (births[row] = exactDate(graph.persons[row].birth)) : birth
  }
}
