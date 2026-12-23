import {
  ancestorGenerations,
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
import { cardSky, type CardSky } from './card_sky'
import { cardSurname, type CardSurname } from './card_surname'
import { cardSurnames, type CardSurnames } from './card_surnames'
import { cardTimeline, type CardTimeline } from './card_timeline'

const NO_FACTS: CardFacts = { facts: [], cast: { viewerIsLiving: true, names: new Map() } }

/** Where the dead were born in a century, or in all of them. The rest of a period says more than a card. */
export type CardOrigins = Pick<OriginsPeriod, 'century' | 'countries'>

/**
 * The tree that cards are computed from: of the living only their place in the family
 * and their gender are left, whatever the tree shows on its pages.
 */
export function treeForCards(tree: TreeData): AnnotatedTree {
  return annotateTree(redactLiving(tree, 'hidden'))
}

/** The same places and links, all of them of the dead. Only for `treeForCards`: it has no data of the living. */
function withNobodyAlive(tree: AnnotatedTree): AnnotatedTree {
  const persons = tree.graph.persons.map((one) => (one.living ? { ...one, living: false } : one))
  return { ...tree, graph: { ...tree.graph, persons } }
}

/**
 * Everything the cards of one viewer may say. What names, dates or places somebody is
 * worked out as if the living were unrecorded; where only recorded places are counted,
 * the living count like the dead, so that no gap tells on them.
 */
export class ViewerCards {
  readonly #viewer: ViewerPerspective
  /** Without a dead ancestor a count of them would say that all are alive, so there is none. */
  readonly #tellsOfTheDead: boolean
  /** The reader slides over the years, and only the year changes. */
  #timeline: { lives: TimelineLives; summary: TimelineSummary } | null = null

  /** `tree` comes from `treeForCards`. Throws `UnknownPersonError`. */
  constructor(
    readonly tree: AnnotatedTree,
    readonly viewerId: string
  ) {
    this.#viewer = new ViewerPerspective(tree.graph, viewerId)
    const { persons, indexById } = tree.graph
    this.#tellsOfTheDead = [...ancestorGenerations(tree.graph, viewerId).keys()].some(
      (id) => id !== viewerId && !persons[indexById.get(id)!].living
    )
  }

  facts(): CardFacts {
    return this.#tellsOfTheDead ? cardFacts(this.tree.graph, this.viewerId) : NO_FACTS
  }

  line(choice: { branch: GrandparentBranch; ranking: LineRanking }): CardLine | null {
    return cardLine(this.tree, this.viewerId, choice)
  }

  numbers(): CardNumbers | null {
    return this.#tellsOfTheDead ? cardNumbers(this.tree, this.viewerId) : null
  }

  /** All the centuries together first, then each one. */
  origins(): CardOrigins[] {
    const { whole, centuries } = new ViewerOrigins(this.tree, this.viewerId).summary()
    return [whole, ...centuries].map(({ century, countries }) => ({ century, countries }))
  }

  fan(): CardFan | null {
    return this.#tellsOfTheDead ? cardFan(this.tree, this.viewerId) : null
  }

  sky(): CardSky | null {
    return this.#tellsOfTheDead ? cardSky(this.tree, this.viewerId) : null
  }

  generations(): KnownGeneration[] {
    return this.#tellsOfTheDead ? cardGenerations(this.tree, this.viewerId) : []
  }

  /**
   * Whoever is alive counts like a dead person without dates, whose years are worked out
   * from their relatives: with fewer in a bar than in the fan, somebody would be missing.
   */
  timeline({ year, untilYear }: { year: number; untilYear: number }): CardTimeline | null {
    if (!this.#tellsOfTheDead) return null
    if (this.#timeline?.lives.untilYear !== untilYear) {
      const lives = new TimelineLives(withNobodyAlive(this.tree), this.viewerId, untilYear)
      this.#timeline = { lives, summary: lives.summary() }
    }
    const { lives, summary } = this.#timeline
    const { hasEstimates } = lives
    return cardTimeline(summary, { year, hasEstimates, alive: lives.aliveIn(year, 0).total })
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
