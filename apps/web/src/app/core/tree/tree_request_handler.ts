import { TreeEngineError, treeEngineErrorCode } from './tree_engine_error'
import type { TreeAnswer, TreeQueryKind } from './tree_queries'
import { TreeQueryEngine } from './tree_query_engine'
import { readTreeRequest, requestId } from './tree_request_reader'
import {
  TREE_WORKER_PROTOCOL,
  type TreeWorkerRequest,
  type TreeWorkerResponse,
} from './tree_worker_protocol'

/** The worker without the thread: one message in, one out, never an exception. */
export class TreeRequestHandler {
  #engine: TreeQueryEngine | null = null

  /** Takes anything: `readTreeRequest` decides whether it is a request. */
  handle(message: unknown): TreeWorkerResponse {
    const envelope = { protocol: TREE_WORKER_PROTOCOL, id: requestId(message) }
    try {
      return { ...envelope, ok: true, answer: this.#answer(readTreeRequest(message)) }
    } catch (error) {
      return { ...envelope, ok: false, code: treeEngineErrorCode(error) }
    }
  }

  #answer(request: TreeWorkerRequest): TreeAnswer<TreeQueryKind> | null {
    if (request.type === 'load') {
      this.#engine = new TreeQueryEngine(request.snapshot)
      return null
    }
    if (this.#engine === null) throw new TreeEngineError('E_NO_TREE')
    return this.#engine.answer(request.query)
  }
}
