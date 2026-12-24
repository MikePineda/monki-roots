import type { TreeSnapshot } from '@monkiroots/shared'
import type { TreeEngineErrorCode } from './tree_engine_error'
import type { TreeAnswer, TreeQuery, TreeQueryKind } from './tree_queries'

/**
 * The messages between the page and `tree.worker.ts`. Plain values only: no
 * classes, no `TreeGraph`. Any change of shape is a new version; the two sides
 * can differ while the service worker updates the app.
 */
export const TREE_WORKER_PROTOCOL = 15

interface Envelope {
  protocol: number
  /** Chosen by the page; the answer repeats it. */
  id: number
}

/** The first message. A worker holds one tree for its whole life. */
export interface LoadTreeRequest extends Envelope {
  type: 'load'
  snapshot: TreeSnapshot
}

export interface QueryTreeRequest extends Envelope {
  type: 'query'
  query: TreeQuery
}

export type TreeWorkerRequest = LoadTreeRequest | QueryTreeRequest

export interface TreeWorkerSuccess extends Envelope {
  ok: true
  /** `null` for a load. */
  answer: TreeAnswer<TreeQueryKind> | null
}

export interface TreeWorkerFailure extends Envelope {
  ok: false
  /** Never a message: it could quote the tree. */
  code: TreeEngineErrorCode
}

export type TreeWorkerResponse = TreeWorkerSuccess | TreeWorkerFailure
