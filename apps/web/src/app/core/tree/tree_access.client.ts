import { Injectable } from '@angular/core'
import { API_V1_PREFIX, type TreeSummary, type UnlockTreeRequest } from '@monkiroots/shared'

export type LookUpResult =
  | { kind: 'found'; tree: TreeSummary }
  | { kind: 'not_found' }
  | { kind: 'offline' }
  | { kind: 'failed' }

export type UnlockResult =
  | { kind: 'unlocked'; tree: TreeSummary }
  | { kind: 'wrong_passphrase' }
  | { kind: 'too_many_attempts'; retryAfterSeconds: number }
  | { kind: 'not_found' }
  | { kind: 'offline' }
  | { kind: 'failed' }

export type LockResult = { kind: 'locked' } | { kind: 'offline' } | { kind: 'failed' }

/** Angular's service worker answers this instead of failing when there is no network. */
const GATEWAY_TIMEOUT = 504

/** The limit per minute, for an answer that does not say how long to wait. */
const DEFAULT_WAIT_SECONDS = 60

/** The first question of a visit waits for the summary: a request that hangs is no connection. */
const LOOK_UP_LIMIT_MS = 30_000

/**
 * The gate of a tree: its summary, `unlock` and `lock`. No method rejects,
 * retries or keeps the passphrase.
 */
@Injectable({ providedIn: 'root' })
export class TreeAccessClient {
  /** Within `LOOK_UP_LIMIT_MS`, its body included. */
  async lookUp(slug: string): Promise<LookUpResult> {
    const request = new AbortController()
    let limit: ReturnType<typeof setTimeout> | undefined
    const late = new Promise<LookUpResult>((resolve) => {
      limit = setTimeout(() => {
        resolve({ kind: 'offline' })
        request.abort()
      }, LOOK_UP_LIMIT_MS)
    })
    try {
      return await Promise.race([this.summary(slug, request.signal), late])
    } finally {
      clearTimeout(limit)
    }
  }

  private async summary(slug: string, signal: AbortSignal): Promise<LookUpResult> {
    const response = await send(slug, '', { method: 'GET', signal })
    switch (response?.status) {
      case 200:
        return withTree(response, 'found')
      case 404:
        return { kind: 'not_found' }
      default:
        return noAnswer(response)
    }
  }

  async unlock(slug: string, passphrase: string): Promise<UnlockResult> {
    const response = await post(slug, '/unlock', { passphrase } satisfies UnlockTreeRequest)
    switch (response?.status) {
      case 200:
        return withTree(response, 'unlocked')
      // 422: not even the shape of a passphrase, such as one that is far too long.
      case 401:
      case 422:
        return { kind: 'wrong_passphrase' }
      case 404:
        return { kind: 'not_found' }
      case 429:
        return { kind: 'too_many_attempts', retryAfterSeconds: retryAfterSeconds(response) }
      default:
        return noAnswer(response)
    }
  }

  async lock(slug: string): Promise<LockResult> {
    const response = await post(slug, '/lock', {})
    return response?.status === 204 ? { kind: 'locked' } : noAnswer(response)
  }
}

/** `null` when the request never got an answer. */
async function send(slug: string, route: string, init: RequestInit): Promise<Response | null> {
  try {
    return await fetch(`${API_V1_PREFIX}/trees/${encodeURIComponent(slug)}${route}`, {
      ...init,
      credentials: 'same-origin',
      cache: 'no-store',
    })
  } catch {
    return null
  }
}

function post(slug: string, route: string, body: object): Promise<Response | null> {
  return send(slug, route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

async function withTree<K extends 'found' | 'unlocked'>(
  response: Response,
  kind: K
): Promise<{ kind: K; tree: TreeSummary } | { kind: 'failed' }> {
  try {
    return { kind, tree: (await response.json()) as TreeSummary }
  } catch {
    return { kind: 'failed' }
  }
}

function noAnswer(response: Response | null): { kind: 'offline' } | { kind: 'failed' } {
  const isOffline = response === null || response.status === GATEWAY_TIMEOUT
  return { kind: isOffline ? 'offline' : 'failed' }
}

function retryAfterSeconds(response: Response): number {
  const seconds = Number(response.headers.get('Retry-After') ?? '')
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : DEFAULT_WAIT_SECONDS
}
