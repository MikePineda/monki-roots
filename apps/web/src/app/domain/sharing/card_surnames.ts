import { surnameOrder, type SurnameLevel } from '../surnames/surname_order'
import type { AnnotatedTree } from '../tree/annotated_tree'

/** "My eight surnames", as far as the dead tell them. */
export interface CardSurnames {
  level: SurnameLevel
  /** In the traditional order. `null` for one that nobody dead carries in its place. */
  surnames: (string | null)[]
}

/**
 * The place of somebody alive is `null`, also when their father is dead and would
 * tell it: a list that says "the surname of my mother" names her. `null` for all when
 * there is nothing to list.
 */
export function cardSurnames(
  tree: AnnotatedTree,
  viewerId: string,
  level: SurnameLevel
): CardSurnames | null {
  const { known, surnames } = surnameOrder(tree, viewerId, level)
  return known === 0 ? null : { level, surnames: surnames.map(({ surname }) => surname) }
}
