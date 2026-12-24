import type { LivingPolicy } from '@monkiroots/shared'
import type { ExploredTree } from '#domain/tree_questions/explored_tree'
import type { PersonRows } from '#domain/tree_questions/person_row'

/** What a tool may ask: one served snapshot, and nothing of any other tree. */
export interface OpenTree {
  name: string
  slug: string
  explored: ExploredTree
  rows: PersonRows
  snapshot: {
    version: number
    livingPolicy: LivingPolicy
    /** ISO 8601. */
    madeAt: string
  }
  /** Ids of the persons whose portrait the app shows. */
  portraits(): Promise<ReadonlySet<string>>
}
