import type { TreeSnapshot, TreeSummary } from '@monkiroots/shared'
import { fictionalSnapshot } from './fictional-family'

export const PASSPHRASE = 'río manso y pan caliente'

/** The tree routes of the API for one tree, `glim`, behind `fetch`. Change a field to change the answers. */
export class FakeTreeServer {
  exists = true
  online = true
  unlocked = false
  snapshotVersion: number | null = 1
  snapshot: TreeSnapshot = fictionalSnapshot()
  /** Seconds to wait; every unlock is refused while it is set. */
  retryAfter: number | null = null
  /** Answers the next request for the summary instead of the server. */
  nextSummary: Promise<Response> | null = null
  /** Method and path of every request. */
  readonly requests: string[] = []

  readonly fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const [, slug, route = ''] = /\/api\/v1\/trees\/([^/]+)(\/\w+)?$/.exec(String(input)) ?? []
    this.requests.push(`${init?.method ?? 'GET'} ${String(input)}`)
    if (!this.online) throw new TypeError('fetch failed')
    if (route === '/lock') {
      this.unlocked = false
      return new Response(null, { status: 204 })
    }
    if (!this.exists || slug !== 'glim') return json(404, { code: 'E_TREE_NOT_FOUND' })
    if (route === '/snapshot') return this.#snapshot()
    if (route === '/unlock') return this.#unlock(String(init?.body))
    const waiting = this.nextSummary
    this.nextSummary = null
    return waiting ?? json(200, this.summary())
  }

  summary(): TreeSummary {
    return {
      slug: 'glim',
      name: 'Familia Glimworth',
      unlocked: this.unlocked,
      snapshotVersion: this.unlocked ? this.snapshotVersion : null,
      legendCutoffYear: this.unlocked ? 1400 : null,
    }
  }

  #snapshot(): Response {
    if (!this.unlocked || this.snapshotVersion === null) {
      return json(404, { code: 'E_TREE_NOT_FOUND' })
    }
    return json(200, this.snapshot, { ETag: `"${this.snapshotVersion}"` })
  }

  #unlock(body: string): Response {
    if (this.retryAfter !== null) {
      const headers = { 'Retry-After': String(this.retryAfter) }
      return json(429, { code: 'E_TOO_MANY_REQUESTS' }, headers)
    }
    const { passphrase } = JSON.parse(body) as { passphrase: string }
    if (passphrase !== PASSPHRASE) return json(401, { code: 'E_INVALID_PASSPHRASE' })
    this.unlocked = true
    return json(200, this.summary())
  }
}

function json(status: number, body: unknown, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify(body), { status, headers })
}
