import type { ServerResponse } from 'node:http'
import type { HttpContext } from '@adonisjs/core/http'

/** Hop-by-hop headers and what the door never forwards (the cookie opens nothing here). */
const DROPPED_REQUEST_HEADERS = new Set([
  'cookie',
  'host',
  'connection',
  'content-length',
  'transfer-encoding',
  'keep-alive',
  'upgrade',
])

/**
 * The Adonis request as a web-standard `Request` for the MCP SDK's
 * `fetch` handler. Headers come from `rawHeaders`, as the client sent them
 * (the framework may rewrite `Accept` on the parsed copy, and the transport
 * needs the original). The body is the raw
 * text the body parser kept (`request.raw()`), never its parsed copy, which
 * turns empty strings into null. `origin` is APP_URL's origin: the URL the
 * client called, whatever the proxies in between rewrote.
 */
export function toWebRequest(ctx: HttpContext, origin: string, signal?: AbortSignal): Request {
  const raw = ctx.request.request.rawHeaders
  const headers = new Headers()
  for (let index = 0; index + 1 < raw.length; index += 2) {
    if (!DROPPED_REQUEST_HEADERS.has(raw[index].toLowerCase())) {
      headers.append(raw[index], raw[index + 1])
    }
  }

  const method = ctx.request.method()
  const init: RequestInit = { method, headers, ...(signal ? { signal } : {}) }
  if (method === 'POST') init.body = ctx.request.raw() ?? ''
  return new Request(new URL(ctx.request.url(true), origin), init)
}

/**
 * Whether the body is a JSON array. Judged on the raw text `toWebRequest`
 * forwards, not on the parsed body: the SDK reads JSON under content types
 * the body parser does not. `\s` covers the byte order marks it skips.
 */
export function isBatch(ctx: HttpContext): boolean {
  return /^\s*\[/.test(ctx.request.raw() ?? '')
}

/** Writes a web-standard `Response` back through the Adonis response. The handler answers JSON only. */
export async function sendWebResponse(ctx: HttpContext, response: Response): Promise<void> {
  ctx.response.status(response.status)
  response.headers.forEach((value, name) => {
    if (name !== 'content-length') ctx.response.header(name, value)
  })
  ctx.response.send(await response.text())
}

/** Aborted when the client goes away before it has its answer, also when it already did. */
export function abortedWithoutAnswer(response: ServerResponse): AbortController {
  const ended = new AbortController()
  const abort = () => {
    if (!response.writableFinished) ended.abort()
  }
  if (response.destroyed) abort()
  else response.once('close', abort)
  return ended
}
