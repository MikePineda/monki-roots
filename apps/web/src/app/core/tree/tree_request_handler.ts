import { TreeEngineError, treeEngineErrorCode } from './tree_engine_error'
import type { TreeAnswer, TreeQueryKind } from './tree_queries'
import { TreeQueryEngine } from './tree_query_engine'
import {
  TREE_WORKER_PROTOCOL,
  type TreeWorkerRequest,
  type TreeWorkerResponse,
} from './tree_worker_protocol'

/** The worker without the thread: one message in, one out, never an exception. */
export class TreeRequestHandler {
  #engine: TreeQueryEngine | null = null

  handle(request: TreeWorkerRequest): TreeWorkerResponse {
    const envelope = { protocol: TREE_WORKER_PROTOCOL, id: request.id }
    try {
      return { ...envelope, ok: true, answer: this.#answer(request) }
    } catch (error) {
      return { ...envelope, ok: false, code: treeEngineErrorCode(error) }
    }
  }

  #answer(request: TreeWorkerRequest): TreeAnswer<TreeQueryKind> | null {
    if (request.protocol !== TREE_WORKER_PROTOCOL) {
      throw new TreeEngineError('E_UNSUPPORTED_PROTOCOL_VERSION')
    }
    if (request.type === 'load') {
      this.#engine = new TreeQueryEngine(request.snapshot)
      return null
    }
    if (this.#engine === null) throw new TreeEngineError('E_NO_TREE')
    return this.#engine.answer(request.query)
  }
}
