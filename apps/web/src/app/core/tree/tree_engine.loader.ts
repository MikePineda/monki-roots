import { Injectable } from '@angular/core'
import type { TreeSnapshot } from '@monkiroots/shared'
import { MainThreadTreeEngine } from './main_thread_tree_engine'
import type { TreeEngine } from './tree_engine'
import { treeEngineErrorCode } from './tree_engine_error'
import { WorkerTreeEngine } from './worker_tree_engine'

/** Loads a snapshot into a new engine: a worker, or this thread when there can be none. */
@Injectable({ providedIn: 'root' })
export class TreeEngineLoader {
  /** Rejects with a `TreeEngineError`. */
  async load(snapshot: TreeSnapshot): Promise<TreeEngine> {
    const worker = startWorker()
    if (worker === null) return MainThreadTreeEngine.load(snapshot)
    try {
      return await WorkerTreeEngine.load(worker, snapshot)
    } catch (error) {
      if (treeEngineErrorCode(error) !== 'E_WORKER_FAILED') throw error
      return MainThreadTreeEngine.load(snapshot)
    }
  }
}

function startWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null
  try {
    // The bundler finds the worker by this exact expression.
    return new Worker(new URL('./tree.worker', import.meta.url), { type: 'module' })
  } catch {
    // Forbidden by a policy: the tree still works, slower.
    return null
  }
}
