import {
  redactLiving,
  type GrandparentBranch,
  type LineRanking,
  type TreeData,
} from '@monkiroots/shared'
import type { OriginsSummary } from '../origins/origin_counts'
import { ViewerOrigins } from '../origins/viewer_origins'
import { annotateTree, type AnnotatedTree } from '../tree/annotated_tree'
import { ViewerPerspective } from '../tree/viewer_perspective'
import { cardFacts, type CardFacts } from './card_facts'
import { cardLine, type CardLine } from './card_line'
import { cardNumbers, type CardNumbers } from './card_numbers'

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

  origins(): OriginsSummary {
    return new ViewerOrigins(this.tree, this.viewerId).summary()
  }
}
