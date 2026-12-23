import { surnamesInOrder } from '@monkiroots/shared'
import type { SurnameLevel } from '../surnames/surname_order'
import type { AnnotatedTree } from '../tree/annotated_tree'

/** "My eight surnames", as far as the dead tell them. */
export interface CardSurnames {
  level: SurnameLevel
  /** In the traditional order. `null` where nobody dead with a recorded surname is. */
  surnames: (string | null)[]
}

/** `graph` has no surname of the living. `null` when there is nothing to list. */
export function cardSurnames(
  { graph }: AnnotatedTree,
  viewerId: string,
  level: SurnameLevel
): CardSurnames | null {
  const surnames = (surnamesInOrder(graph, viewerId, level).surnames ?? []).map(
    ({ surname }) => surname
  )
  return surnames.every((surname) => surname === null) ? null : { level, surnames }
}
