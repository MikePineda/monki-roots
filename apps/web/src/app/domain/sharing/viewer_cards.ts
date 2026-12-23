import {
  redactLiving,
  type GrandparentBranch,
  type LineRanking,
  type TreeData,
} from '@monkiroots/shared'
import type { OriginsPeriod } from '../origins/origin_counts'
import { ViewerOrigins } from '../origins/viewer_origins'
import { annotateTree, type AnnotatedTree } from '../tree/annotated_tree'
import { ViewerPerspective } from '../tree/viewer_perspective'
import { cardFacts, type CardFacts } from './card_facts'
import { cardLine, type CardLine } from './card_line'
import { cardNumbers, type CardNumbers } from './card_numbers'

/** Where the dead were born in a century, or in all of them. The rest of a period says more than a card. */
export type CardOrigins = Pick<OriginsPeriod, 'century' | 'countries'>

/**
 * The tree a card is computed from: of the living only their place in the family
 * and their gender are left, whatever the tree shows on its pages.
 */
export function treeForCards(tree: TreeData): AnnotatedTree {
  return annotateTree(redactLiving(tree, 'hidden'))
}

/**
 * Everything the cards of one viewer may say, as if the living were absent. No
 * card is made from what a page shows: a page may tell of the living, and a card not.
 */
export class ViewerCards {
  readonly #viewer: ViewerPerspective

  /** `tree` comes from `treeForCards`. Throws `UnknownPersonError`. */
  constructor(
    readonly tree: AnnotatedTree,
    readonly viewerId: string
  ) {
    this.#viewer = new ViewerPerspective(tree.graph, viewerId)
  }

  facts(): CardFacts {
    return cardFacts(this.tree.graph, this.#viewer)
  }

  line(choice: { branch: GrandparentBranch; ranking: LineRanking }): CardLine | null {
    return cardLine(this.tree, this.#viewer, choice)
  }

  numbers(): CardNumbers {
    return cardNumbers(this.tree, this.viewerId)
  }

  /** All the centuries together first, then each one. */
  origins(): CardOrigins[] {
    const { whole, centuries } = new ViewerOrigins(this.tree, this.viewerId).summary()
    return [whole, ...centuries].map(({ century, countries }) => ({ century, countries }))
  }
}
