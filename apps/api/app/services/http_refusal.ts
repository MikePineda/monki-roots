import { STATUS_CODES } from 'node:http'
import type { ServerResponse } from 'node:http'
import type { Duplex } from 'node:stream'
import type { ApiErrorBody } from '@monkiroots/shared'
import { PROTECTIVE_HEADERS } from '#domain/protective_headers'

/** Requests that are refused before any middleware runs. */
const REFUSALS = {
  400: { code: 'E_BAD_REQUEST', message: 'The request is malformed' },
  /** The answer of `TreeApiError`, for a portrait whose address does not decode. */
  404: { code: 'E_TREE_NOT_FOUND', message: 'There is no such tree' },
  408: { code: 'E_REQUEST_TIMEOUT', message: 'The request took too long' },
  413: { code: 'E_PAYLOAD_TOO_LARGE', message: 'The request is too large' },
  417: { code: 'E_EXPECTATION_FAILED', message: 'The expectation is not supported' },
  431: { code: 'E_HEADERS_TOO_LARGE', message: 'The headers are too large' },
} as const satisfies Record<number, ApiErrorBody>

export type RefusalStatus = keyof typeof REFUSALS

function contentOf(status: RefusalStatus) {
  const body = JSON.stringify(REFUSALS[status])
  const headers = {
    ...PROTECTIVE_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(Buffer.byteLength(body)),
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    'Connection': 'close',
  }
  return { body, headers }
}

export function refuseRequest(response: ServerResponse, status: RefusalStatus): void {
  const { body, headers } = contentOf(status)
  response.writeHead(status, headers).end(body)
}

/** For bytes that never became a request, so there is no response object. */
export function refuseSocket(socket: Duplex, status: RefusalStatus): void {
  const { body, headers } = contentOf(status)
  const lines = Object.entries(headers).map(([name, value]) => `${name}: ${value}`)
  const head = [`HTTP/1.1 ${status} ${STATUS_CODES[status]}`, ...lines].join('\r\n')
  socket.end(`${head}\r\n\r\n${body}`, () => socket.destroy())
}
