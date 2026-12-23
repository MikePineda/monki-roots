import type { TreeSnapshot } from '@monkiroots/shared'
import { LINE_END_LISTS } from '../../domain/line_ends/line_end_lists'
import { GRANDPARENTS } from '../../domain/tree/grandparent_slot'
import { TreeEngineError } from './tree_engine_error'
import { isTreeQueryKind, type TreeQuery } from './tree_queries'
import { TREE_WORKER_PROTOCOL, type TreeWorkerRequest } from './tree_worker_protocol'

/** Answers a message without a usable id. The page counts from 1, so nobody waits for it. */
export const NO_REQUEST_ID = 0

type Fields = Readonly<Record<string, unknown>>

/** The id to answer to, also when the rest of the message is no good. */
export function requestId(message: unknown): number {
  const id = isPlainObject(message) ? message['id'] : undefined
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? id : NO_REQUEST_ID
}

/** Checks the shape of a message before anything uses it. Throws a `TreeEngineError`. */
export function readTreeRequest(message: unknown): TreeWorkerRequest {
  const id = requestId(message)
  if (!isPlainObject(message) || id === NO_REQUEST_ID) {
    throw new TreeEngineError('E_INVALID_REQUEST')
  }
  const { protocol, type, snapshot, query } = message
  if (protocol !== TREE_WORKER_PROTOCOL) {
    throw new TreeEngineError('E_UNSUPPORTED_PROTOCOL_VERSION')
  }
  if (type === 'load' && isPlainObject(snapshot)) {
    // `decodeSnapshot` checks its version.
    return { protocol, id, type, snapshot: snapshot as unknown as TreeSnapshot }
  }
  if (type === 'query' && isPlainObject(query)) {
    if (!isTreeQueryKind(query['kind'])) throw new TreeEngineError('E_UNKNOWN_QUERY')
    const cutoff = query['legendCutoffYear']
    const isCutoff = cutoff === undefined || Number.isSafeInteger(cutoff)
    const centre = query['centreId']
    const isCentre = centre === undefined || typeof centre === 'string'
    const isPage = query['kind'] !== 'lineEndsPage' || asksForAPage(query)
    if (typeof query['viewerId'] === 'string' && isCutoff && isCentre && isPage) {
      return { protocol, id, type, query: query as unknown as TreeQuery }
    }
  }
  throw new TreeEngineError('E_INVALID_REQUEST')
}

/** `list` picks a field by its name and `page` a place in it: neither may be anything else. */
function asksForAPage({ list, branch, page }: Fields): boolean {
  return (
    (LINE_END_LISTS as readonly unknown[]).includes(list) &&
    (branch === null || (GRANDPARENTS as readonly unknown[]).includes(branch)) &&
    typeof page === 'number' &&
    Number.isSafeInteger(page) &&
    page >= 0
  )
}

/** By shape, not by `Object.prototype`: a message may come from another realm. */
function isPlainObject(value: unknown): value is Fields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const prototype: unknown = Object.getPrototypeOf(value)
  return prototype === null || Object.getPrototypeOf(prototype) === null
}
