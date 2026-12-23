import {
  redactLiving,
  type GrandparentBranch,
  type LineRanking,
  type TreeData,
} from '@monkiroots/shared'
import type { KnownGeneration } from '../line_ends/known_generations'
import type { OriginsPeriod } from '../origins/origin_counts'
import { ViewerOrigins } from '../origins/viewer_origins'
import type { SurnameLevel } from '../surnames/surname_order'
import { TimelineLives, type TimelineSummary } from '../timeline/timeline_lives'
import { annotateTree, type AnnotatedTree } from '../tree/annotated_tree'
import { ViewerPerspective } from '../tree/viewer_perspective'
import { cardAncestor, type CardAncestor } from './card_ancestor'
import { cardFacts, type CardFacts } from './card_facts'
import { cardFan, type CardFan } from './card_fan'
import { cardGenerations } from './card_generations'
import { cardLine, type CardLine } from './card_line'
import { cardNumbers, type CardNumbers } from './card_numbers'
import { cardSurname, type CardSurname } from './card_surname'
import { cardSurnames, type CardSurnames } from './card_surnames'
import { cardTimeline, type CardTimeline } from './card_timeline'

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
  /** The reader slides over the years, and only the year changes. */
  #timeline: { lives: TimelineLives; summary: TimelineSummary } | null = null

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
  fan(): CardFan | null {
    return cardFan(this.tree, this.viewerId)
  }

  generations(): KnownGeneration[] {
    return cardGenerations(this.tree, this.viewerId)
  }

  timeline({ year, untilYear }: { year: number; untilYear: number }): CardTimeline | null {
    if (this.#timeline?.lives.untilYear !== untilYear) {
      const lives = new TimelineLives(this.tree, this.viewerId, untilYear)
      this.#timeline = { lives, summary: lives.summary() }
    }
    const { lives, summary } = this.#timeline
    return cardTimeline(summary, { year, untilYear, alive: lives.aliveIn(year, 0).total })
  }

  surnames(level: SurnameLevel): CardSurnames | null {
    return cardSurnames(this.tree, this.viewerId, level)
  }

  surname(key: string): CardSurname | null {
    return cardSurname(this.tree, this.viewerId, key)
  }

  /** Throws `UnknownPersonError`. */
  ancestor(personId: string): CardAncestor | null {
    return cardAncestor(this.tree, this.#viewer, personId)
  }
}
