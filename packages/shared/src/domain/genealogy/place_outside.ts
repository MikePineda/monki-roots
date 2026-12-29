import type { ParentStep } from './ahnentafel.ts'
import { isRecorded, NO_PERSON } from './tree_graph.ts'
import type { TreeGraph } from './tree_graph.ts'

/**
 * Whether a place above somebody is one that the tree could not fill: the last person on
 * the way to it is no record. It is then the place of somebody the tree does not have, or
 * of a parent of theirs that nobody was ever asked to record, or it is above those. An
 * empty place above a record is a gap of the tree instead, which somebody may fill.
 * `path` goes from that somebody up: their parent first.
 */
export function isPlaceOutside(
  graph: Pick<TreeGraph, 'fatherOf' | 'motherOf' | 'recordedPersons'>,
  from: number,
  path: readonly ParentStep[]
): boolean {
  let last = from
  for (const step of path) {
    const parent = (step === 'father' ? graph.fatherOf : graph.motherOf)[last]
    if (parent === NO_PERSON) break
    last = parent
  }
  return !isRecorded(graph, last)
}
