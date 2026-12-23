import type { TreeAnswer, TreeQuery, TreeQueryKind } from './tree_queries'

/** One loaded tree that answers questions, wherever it runs. */
export interface TreeEngine {
  /** Rejects with a `TreeEngineError`. */
  ask<K extends TreeQueryKind>(query: TreeQuery<K>): Promise<TreeAnswer<K>>
  /** Forgets the tree. Pending and later questions reject with `E_ENGINE_CLOSED`. */
  close(): void
}
