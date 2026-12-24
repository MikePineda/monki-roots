import { Injectable } from '@angular/core'
import {
  API_V1_PREFIX,
  type ApproveAssistantRequest,
  type AssistantDecision,
  type AssistantRequest,
} from '@monkiroots/shared'

type NoAnswer = { kind: 'offline' } | { kind: 'failed' }

export type ReadResult = { kind: 'found'; request: AssistantRequest } | { kind: 'gone' } | NoAnswer

export type DecisionResult =
  | { kind: 'decided'; redirectUrl: string }
  /** The request expired, or somebody answered it already. */
  | { kind: 'gone' }
  /** No such tree, another passphrase or a tree that takes no assistants: the server does not say. */
  | { kind: 'refused' }
  | { kind: 'too_many_attempts'; retryAfterSeconds: number }
  | NoAnswer

/** Angular's service worker answers this instead of failing when there is no network. */
const GATEWAY_TIMEOUT = 504

/** The limit per minute, for an answer that does not say how long to wait. */
const DEFAULT_WAIT_SECONDS = 60

/** An assistant that asks to read a tree. No method rejects, retries or keeps the passphrase. */
@Injectable({ providedIn: 'root' })
export class AssistantRequestsClient {
  async read(requestId: string): Promise<ReadResult> {
    const response = await send(requestId, '', { method: 'GET' })
    if (response?.status === 404) return { kind: 'gone' }
    const request = response?.status === 200 ? await bodyOf<AssistantRequest>(response) : null
    return request === null ? noAnswer(response) : { kind: 'found', request }
  }

  approve(requestId: string, proof: ApproveAssistantRequest): Promise<DecisionResult> {
    return decide(requestId, '/approve', proof)
  }

  deny(requestId: string): Promise<DecisionResult> {
    return decide(requestId, '/deny', {})
  }
}

async function decide(requestId: string, route: string, body: object): Promise<DecisionResult> {
  const response = await send(requestId, route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  switch (response?.status) {
    case 200: {
      const decision = await bodyOf<AssistantDecision>(response)
      return decision === null
        ? { kind: 'failed' }
        : { kind: 'decided', redirectUrl: decision.redirectUrl }
    }
    case 404: {
      const problem = await bodyOf<{ code?: string }>(response)
      return { kind: problem?.code === 'E_REQUEST_NOT_FOUND' ? 'gone' : 'refused' }
    }
    // Not even the shape of an address or of a passphrase.
    case 422:
      return { kind: 'refused' }
    case 429: {
      const seconds = Math.ceil(Number(response.headers.get('Retry-After') ?? ''))
      return {
        kind: 'too_many_attempts',
        retryAfterSeconds: seconds > 0 ? seconds : DEFAULT_WAIT_SECONDS,
      }
    }
    default:
      return noAnswer(response)
  }
}

/** `null` when the request never got an answer. */
async function send(requestId: string, route: string, init: RequestInit): Promise<Response | null> {
  try {
    const url = `${API_V1_PREFIX}/oauth/requests/${encodeURIComponent(requestId)}${route}`
    return await fetch(url, { ...init, credentials: 'same-origin', cache: 'no-store' })
  } catch {
    return null
  }
}

async function bodyOf<T>(response: Response): Promise<T | null> {
  try {
    return (await response.json()) as T
  } catch {
    return null
  }
}

function noAnswer(response: Response | null): NoAnswer {
  const isOffline = response === null || response.status === GATEWAY_TIMEOUT
  return { kind: isOffline ? 'offline' : 'failed' }
}
