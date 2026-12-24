/**
 * What `/mcp` serves, by name. A list of what is allowed: a new version of the SDK that
 * learns another method, such as one that keeps a request open, serves nothing new here.
 */
const REQUESTS = new Set(['initialize', 'ping', 'server/discover', 'tools/call', 'tools/list'])
const NOTIFICATIONS = new Set(['notifications/cancelled', 'notifications/initialized'])

type Id = string | number | null

export type MessageVerdict =
  | { kind: 'serve' }
  /** A notification nobody needs: it gets no answer, so it is taken and forgotten. */
  | { kind: 'ignore' }
  | { kind: 'refuse'; status: number; id: Id; error: { code: number; message: string } }

/** Judges one JSON-RPC message by the text that the SDK is going to read. */
export function judgeMessage(raw: string): MessageVerdict {
  let message: unknown
  try {
    message = JSON.parse(raw.replace(/^\uFEFF/, ''))
  } catch {
    return refusal(400, null, -32700, 'The body is not JSON')
  }
  if (typeof message !== 'object' || message === null || Array.isArray(message)) {
    return refusal(400, null, -32600, 'Send one JSON-RPC message')
  }
  const { method, id } = message as { method?: unknown; id?: unknown }
  const known: Id = typeof id === 'string' || typeof id === 'number' ? id : null
  if (typeof method !== 'string') return refusal(400, known, -32600, 'The message has no method')
  if (id === undefined) return { kind: NOTIFICATIONS.has(method) ? 'serve' : 'ignore' }
  return REQUESTS.has(method) ? { kind: 'serve' } : refusal(200, known, -32601, 'Method not found')
}

function refusal(status: number, id: Id, code: number, message: string): MessageVerdict {
  return { kind: 'refuse', status, id, error: { code, message } }
}
