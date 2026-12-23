import type { TreeSnapshot } from '@monkiroots/shared'
import type { TreeEngine } from './tree_engine'
import { TreeEngineError, treeEngineErrorCode, type TreeEngineErrorCode } from './tree_engine_error'
import type { TreeAnswer, TreeQuery, TreeQueryKind } from './tree_queries'
import {
  TREE_WORKER_PROTOCOL,
  type TreeWorkerRequest,
  type TreeWorkerResponse,
} from './tree_worker_protocol'

/** The part of `Worker` this engine uses. */
export type TreeWorkerPort = Pick<Worker, 'postMessage' | 'terminate' | 'addEventListener'>

type RequestBody = TreeWorkerRequest extends infer R
  ? R extends TreeWorkerRequest
    ? Omit<R, 'protocol' | 'id'>
    : never
  : never

interface Pending {
  resolve: (answer: TreeWorkerResponse & { ok: true }) => void
  reject: (error: TreeEngineError) => void
}

/** Talks to a tree in `tree.worker.ts`. Closing it ends the thread and frees the tree. */
export class WorkerTreeEngine implements TreeEngine {
  readonly #worker: TreeWorkerPort
  readonly #pending = new Map<number, Pending>()
  #lastId = 0
  #ended: TreeEngineErrorCode | null = null

  private constructor(worker: TreeWorkerPort) {
    this.#worker = worker
    worker.addEventListener('message', (event) =>
      this.#receive((event as MessageEvent<TreeWorkerResponse>).data)
    )
    // The script did not load, or a message could not be read.
    worker.addEventListener('error', () => this.#end('E_WORKER_FAILED'))
    worker.addEventListener('messageerror', () => this.#end('E_WORKER_FAILED'))
  }

  /** Rejects with a `TreeEngineError`; the worker is then already closed. */
  static async load(worker: TreeWorkerPort, snapshot: TreeSnapshot): Promise<WorkerTreeEngine> {
    const engine = new WorkerTreeEngine(worker)
    try {
      await engine.#send({ type: 'load', snapshot })
      return engine
    } catch (error) {
      engine.close()
      throw error
    }
  }

  async ask<K extends TreeQueryKind>(query: TreeQuery<K>): Promise<TreeAnswer<K>> {
    const { answer } = await this.#send({ type: 'query', query: query as TreeQuery })
    return answer as TreeAnswer<K>
  }

  close(): void {
    this.#end('E_ENGINE_CLOSED')
  }

  #send(body: RequestBody): Promise<TreeWorkerResponse & { ok: true }> {
    return new Promise((resolve, reject) => {
      if (this.#ended !== null) {
        reject(new TreeEngineError(this.#ended))
        return
      }
      const id = ++this.#lastId
      this.#pending.set(id, { resolve, reject })
      this.#worker.postMessage({ ...body, protocol: TREE_WORKER_PROTOCOL, id })
    })
  }

  #receive(response: TreeWorkerResponse): void {
    const pending = this.#pending.get(response.id)
    if (pending === undefined) return
    this.#pending.delete(response.id)
    if (response.protocol !== TREE_WORKER_PROTOCOL) {
      pending.reject(new TreeEngineError('E_UNSUPPORTED_PROTOCOL_VERSION'))
    } else if (response.ok) {
      pending.resolve(response)
    } else {
      pending.reject(new TreeEngineError(treeEngineErrorCode(response)))
    }
  }

  #end(code: TreeEngineErrorCode): void {
    if (this.#ended !== null) return
    this.#ended = code
    this.#worker.terminate()
    for (const { reject } of this.#pending.values()) reject(new TreeEngineError(code))
    this.#pending.clear()
  }
}
