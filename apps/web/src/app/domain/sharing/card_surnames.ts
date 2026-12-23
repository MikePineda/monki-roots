import { surnamesInOrder } from '@monkiroots/shared'
import type { SurnameLevel } from '../surnames/surname_order'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { deceasedCarriers } from './deceased_carriers'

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
    ancestor === null ? null : (deceasedCarriers(graph, ancestor.personId).at(0)?.surname ?? null)
  )
  return told.every((surname) => surname === null) ? null : { level, surnames: told }
}
