import type { InvitationView, PortraitEntry, TreeSnapshot, TreeSummary } from '@monkiroots/shared'
import { fictionalSnapshot } from './fictional-family'
import { FAKE_SECRET } from './visitor-requests'

export const PASSPHRASE = 'río manso y pan caliente'

/** The tree routes of the API for one tree, `glim`, behind `fetch`. Change a field to change the answers. */
export class FakeTreeServer {
  exists = true
  online = true
  unlocked = false
  snapshotVersion: number | null = 1
  snapshot: TreeSnapshot = fictionalSnapshot()
  /** Who has a portrait. The images themselves are asked for by the browser, never by `fetch`. */
  portraits: PortraitEntry[] = []
  /** Whether this browser came in with the passphrase, and so keeps the tree. */
  keeper = false
  /** Set when the tree takes assistants. */
  connectorUrl: string | null = null
  /** Seconds to wait; every unlock is refused while it is set. */
  retryAfter: number | null = null
  /** Answers the next request for the summary instead of the server. */
  nextSummary: Promise<Response> | null = null
  /** The links of this device, newest first. */
  invitations: InvitationView[] = []
  /** Answers every request about the links in place of the server, while it is set. */
  refusedLinks: { status: number; code: string; retryAfter?: number } | null = null
  /** Links it lists and does not withdraw: they answer as if they were of another device. */
  goneLinks: number[] = []
  #served: TreeSnapshot | null = null
  /** Method and path of every request. */
  readonly requests: string[] = []

  readonly fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const [, slug, route = ''] = /\/api\/v1\/trees\/([^/]+)(\/[\w/]+)?$/.exec(String(input)) ?? []
    this.requests.push(`${init?.method ?? 'GET'} ${String(input)}`)
    if (!this.online) throw new TypeError('fetch failed')
    if (route === '/lock') {
      this.unlocked = false
      return new Response(null, { status: 204 })
    }
    if (!this.exists || slug !== 'glim') return json(404, { code: 'E_TREE_NOT_FOUND' })
    if (route === '/snapshot') return this.#snapshot(new Headers(init?.headers))
    if (route === '/portraits') return this.#portraits(new Headers(init?.headers))
    if (route.startsWith('/invitations')) {
      return this.#links(init?.method ?? 'GET', Number(route.split('/')[2]))
    }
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
      ...(this.unlocked && this.connectorUrl !== null && { connectorUrl: this.connectorUrl }),
      ...(this.unlocked && this.keeper && { keeper: true as const }),
    }
  }

  #links(method: string, id: number): Response {
    if (!this.unlocked) return json(404, { code: 'E_TREE_NOT_FOUND' })
    if (this.refusedLinks !== null) {
      const { status, code, retryAfter } = this.refusedLinks
      const headers: Record<string, string> =
        retryAfter === undefined ? {} : { 'Retry-After': String(retryAfter) }
      return json(status, { code }, headers)
    }
    if (method === 'GET') return json(200, { invitations: this.invitations })
    if (method === 'DELETE') {
      if (!this.invitations.some((one) => one.id === id) || this.goneLinks.includes(id)) {
        return json(404, { code: 'E_INVITATION_NOT_FOUND' })
      }
      this.invitations = this.invitations.map((one) =>
        one.id === id
          ? { ...one, state: 'withdrawn' as const, withdrawnAt: new Date().toISOString() }
          : one
      )
      return new Response(null, { status: 204 })
    }
    const invitation = fakeInvitation({ id: this.invitations.length + 1 })
    this.invitations = [invitation, ...this.invitations]
    return json(201, { invitation, secret: FAKE_SECRET })
  }

  #snapshot(sent: Headers): Response {
    if (!this.unlocked || this.snapshotVersion === null) {
      return json(404, { code: 'E_TREE_NOT_FOUND' })
    }
    // Another tree under the same version is not the one the client has.
    const known = this.snapshot === this.#served ? sent : new Headers()
    this.#served = this.snapshot
    return revalidated(known, `"${this.snapshotVersion}"`, this.snapshot)
  }

  #portraits(sent: Headers): Response {
    if (!this.unlocked || this.snapshotVersion === null) {
      return json(404, { code: 'E_TREE_NOT_FOUND' })
    }
    const etag = `"${JSON.stringify(this.portraits).replaceAll('"', '')}"`
    return revalidated(sent, etag, { portraits: this.portraits })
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

const DAY_MS = 24 * 60 * 60 * 1000

/** A link made now, for fifty entries in thirty days. */
export function fakeInvitation(rest: Partial<InvitationView> = {}): InvitationView {
  const now = Date.now()
  return {
    ...{ id: 1, createdAt: new Date(now).toISOString(), usedCount: 0, maxUses: 50 },
    ...{ expiresAt: new Date(now + 30 * DAY_MS).toISOString(), lastUsedAt: null },
    ...{ withdrawnAt: null, state: 'open', ...rest },
  }
}

function json(status: number, body: unknown, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify(body), { status, headers })
}

function revalidated(sent: Headers, etag: string, body: unknown): Response {
  if (sent.get('If-None-Match') === etag) return new Response(null, { status: 304 })
  return json(200, body, { ETag: etag })
}
