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
    const isAsked = asksForWhatItNeeds(query)
    if (typeof query['viewerId'] === 'string' && isCutoff && isCentre && isAsked) {
      return { protocol, id, type, query: query as unknown as TreeQuery }
    }
  }
  throw new TreeEngineError('E_INVALID_REQUEST')
}

/** What picks a field by its name, a page, a year or a country may not be anything else. */
function asksForWhatItNeeds(query: Fields): boolean {
  const { list, branch, page, year, untilYear, countryCode, century } = query
  switch (query['kind'] as TreeQuery['kind']) {
    case 'lineEndsPage':
      return (
        (LINE_END_LISTS as readonly unknown[]).includes(list) &&
        (branch === null || isGrandparent(branch)) &&
        isPage(page)
      )
    case 'timeline':
      return isYear(untilYear)
    case 'aliveInYear':
      return isYear(untilYear) && isYear(year) && isPage(page)
    case 'lifeLine':
      return isYear(untilYear) && isGrandparent(branch)
    case 'bornInCountry':
      return isCountryCode(countryCode) && (century === null || isYear(century)) && isPage(page)
    default:
      return true
  }
}

function isGrandparent(value: unknown): boolean {
  return (GRANDPARENTS as readonly unknown[]).includes(value)
}

function isPage(value: unknown): boolean {
  return Number.isSafeInteger(value) && (value as number) >= 0
}

function isCountryCode(value: unknown): boolean {
  return typeof value === 'string' && /^[A-Z]{2}$/.test(value)
}

/** There is no year 0, nor a century 0. */
function isYear(value: unknown): boolean {
  return Number.isSafeInteger(value) && value !== 0
}

/** By shape, not by `Object.prototype`: a message may come from another realm. */
function isPlainObject(value: unknown): value is Fields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const prototype: unknown = Object.getPrototypeOf(value)
  return prototype === null || Object.getPrototypeOf(prototype) === null
}
