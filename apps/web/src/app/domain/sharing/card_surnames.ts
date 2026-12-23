import { surnameOrder, SURNAME_LEVELS, type SurnameLevel } from '../surnames/surname_order'
import type { AnnotatedTree } from '../tree/annotated_tree'

/** More than sixteen names in one image nobody reads. */
const LAST_LEVEL_ON_A_CARD = 4
export const CARD_SURNAME_LEVELS = SURNAME_LEVELS.filter((level) => level <= LAST_LEVEL_ON_A_CARD)

/** "My eight surnames", as far as the dead tell them. */
export interface CardSurnames {
  level: SurnameLevel
  /** In the traditional order. `null` for one that nobody dead carries in its place. */
  surnames: (string | null)[]
}

/** What the page shows, or the most that a card has room for. */
export function cardSurnameLevel(level: SurnameLevel): SurnameLevel {
  return Math.min(level, LAST_LEVEL_ON_A_CARD) as SurnameLevel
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
