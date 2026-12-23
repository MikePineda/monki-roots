import type { TreeSnapshot } from '@monkiroots/shared'
import type { TreeEngine } from './tree_engine'
import { TreeEngineError, treeEngineErrorCode } from './tree_engine_error'
import type { TreeAnswer, TreeQuery, TreeQueryKind } from './tree_queries'
import type { TreeQueryEngine } from './tree_query_engine'

/** The same answers without a worker: slower to load, and the page waits meanwhile. */
export class MainThreadTreeEngine implements TreeEngine {
  #engine: TreeQueryEngine | null

  private constructor(engine: TreeQueryEngine) {
    this.#engine = engine
  }

  /** The genealogy code is downloaded only when this fallback is needed. */
  static async load(snapshot: TreeSnapshot): Promise<MainThreadTreeEngine> {
    const { TreeQueryEngine } = await import('./tree_query_engine')
    try {
      return new MainThreadTreeEngine(new TreeQueryEngine(snapshot))
    } catch (error) {
      throw new TreeEngineError(treeEngineErrorCode(error))
    }
  }

  async ask<K extends TreeQueryKind>(query: TreeQuery<K>): Promise<TreeAnswer<K>> {
    // Like the worker, never in the same turn as the question.
    await Promise.resolve()
    if (this.#engine === null) throw new TreeEngineError('E_ENGINE_CLOSED')
    try {
      return this.#engine.answer(query)
    } catch (error) {
      throw new TreeEngineError(treeEngineErrorCode(error))
    }
  }

  close(): void {
    this.#engine = null
  }
}
