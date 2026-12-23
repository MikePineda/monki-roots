import {
  paternalSurname,
  personIndex,
  surnameThread,
  surnamesInOrder,
  type TreeGraph,
} from '@monkiroots/shared'
import type { SurnameLevel } from '../surnames/surname_order'
import type { AnnotatedTree } from '../tree/annotated_tree'

/** "My eight surnames", as far as the dead tell them. */
export interface CardSurnames {
  level: SurnameLevel
  /** In the traditional order. `null` for one that nobody dead in its line carries. */
  surnames: (string | null)[]
}

/**
 * The surnames of the page, from the tree of the page: the living may tell where a field
 * splits. One is here only when somebody dead in its line, from father to father, has it
 * recorded, and it is written as they wrote it. `null` when there is nothing to list.
 */
export function cardSurnames(
  { graph }: AnnotatedTree,
  viewerId: string,
  level: SurnameLevel
): CardSurnames | null {
  const { surnames } = surnamesInOrder(graph, viewerId, level)
  const told = (surnames ?? []).map(({ ancestor }) =>
    ancestor === null ? null : toldByTheDead(graph, ancestor.personId)
  )
  return told.every((surname) => surname === null) ? null : { level, surnames: told }
}

/** The surname of this person as the nearest dead one in their line, from father to father, has it. */
function toldByTheDead(graph: TreeGraph, personId: string): string | null {
  const steps = surnameThread(graph, personId)?.steps ?? []
  const dead = steps.find((step) => !graph.persons[personIndex(graph, step.personId)].living)
  return dead === undefined ? null : (paternalSurname(graph, dead.personId)?.surname ?? null)
}
