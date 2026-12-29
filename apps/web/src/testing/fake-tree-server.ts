import type {
  FeedbackEntry,
  FeedbackNote,
  FeedbackState,
  InvitationView,
  PortraitEntry,
  TreeSnapshot,
  TreeSummary,
  VisitorAnswer,
  VisitorRecord,
} from '@monkiroots/shared'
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
  /**
   * How coming in by `FAKE_SECRET` ends. `closed` is what the server says of a link that was
   * withdrawn, is too old or never was: it gives no reason.
   */
  entryLink: 'open' | 'closed' | { status: number; code: string; retryAfter?: number } = 'open'
  /** What coming in by a link waits for before it is answered. */
  holdEntry: Promise<void> | null = null
  /** Everything this session said about itself, the last one at the end. */
  readonly saidAnswers: VisitorAnswer[] = []
  /** Links it lists and does not withdraw: they answer as if they were of another device. */
  goneLinks: number[] = []
  /** What this session said about itself. */
  ownVisitor: VisitorRecord | null = null
  /** The inbox of the keeper: who came in, and the notes, newest first. */
  visitors: VisitorRecord[] = []
  notes: FeedbackEntry[] = []
  /** How many rows a page of the inbox has. */
  perPage = 50
  /** Answers every request about notes and visitors in place of the server, while it is set. */
  refusedInbox: { status: number; code: string; retryAfter?: number } | null = null
  /** Every note that arrived. */
  readonly sentNotes: FeedbackNote[] = []
  /** What a request about notes and visitors waits for before it is answered. */
  holdInbox: Promise<void> | null = null
  #served: TreeSnapshot | null = null
  /** Method and path of every request. */
  readonly requests: string[] = []

  readonly fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const [, slug, route = '', page] =
      /\/api\/v1\/trees\/([^/]+)(\/[\w/]+)?(?:\?page=(\d+))?$/.exec(String(input)) ?? []
    this.requests.push(`${init?.method ?? 'GET'} ${String(input)}`)
    if (!this.online) throw new TypeError('fetch failed')
    if (route === '/lock') {
      this.unlocked = false
      return new Response(null, { status: 204 })
    }
    if (!this.exists || slug !== 'glim') return json(404, { code: 'E_TREE_NOT_FOUND' })
    if (route === '/snapshot') return this.#snapshot(new Headers(init?.headers))
    if (route === '/portraits') return this.#portraits(new Headers(init?.headers))
    if (route === '/invitations/redeem') {
      await this.holdEntry
      return this.#redeem(String(init?.body))
    }
    if (route.startsWith('/invitations')) {
      return this.#links(init?.method ?? 'GET', Number(route.split('/')[2]))
    }
    if (/^\/(?:visitors?|feedback)\b/.test(route)) {
      await this.holdInbox
      if (!this.online) throw new TypeError('fetch failed')
      return this.#inbox(init?.method ?? 'GET', route, Number(page ?? 1), init?.body)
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

  #redeem(body: string): Response {
    const { secret } = JSON.parse(body) as { secret: string }
    if (typeof this.entryLink === 'object') {
      const { status, code, retryAfter } = this.entryLink
      return json(status, { code }, retryAfter ? { 'Retry-After': `${retryAfter}` } : {})
    }
    if (secret !== FAKE_SECRET || this.entryLink === 'closed') {
      return json(404, { code: 'E_INVITATION_NOT_FOUND' })
    }
    this.unlocked = true
    return json(200, this.summary())
  }

  #inbox(method: string, route: string, page: number, body: unknown): Response {
    if (!this.unlocked) return json(404, { code: 'E_TREE_NOT_FOUND' })
    if (this.refusedInbox !== null) {
      const { status, code, retryAfter } = this.refusedInbox
      return json(
        status,
        { code },
        retryAfter === undefined ? {} : { 'Retry-After': `${retryAfter}` }
      )
    }
    const [, kind, id] = route.split('/')
    if (kind === 'visitor' && method === 'PUT') {
      const answer = JSON.parse(String(body)) as VisitorAnswer
      this.saidAnswers.push(answer)
      this.ownVisitor = fakeVisitor(answer)
      return json(200, this.ownVisitor)
    }
    if (kind === 'visitor') return json(200, { visitor: this.ownVisitor })
    if (kind === 'feedback' && method === 'POST') {
      const note = JSON.parse(String(body)) as FeedbackNote
      this.sentNotes.push(note)
      return json(201, { id: this.sentNotes.length, createdAt: new Date().toISOString() })
    }
    if (!this.keeper) return json(403, { code: 'E_KEEPER_ONLY' })
    if (method === 'GET') {
      const rows = kind === 'visitors' ? this.visitors : this.notes
      const shown = rows.slice((page - 1) * this.perPage, page * this.perPage)
      const answer = { page, perPage: this.perPage, total: rows.length }
      return json(200, { [kind]: shown, ...answer })
    }
    const isIt = (one: { id: number }) => one.id === Number(id)
    const rows: { id: number }[] = kind === 'visitors' ? this.visitors : this.notes
    if (!rows.some(isIt)) {
      return json(404, {
        code: kind === 'visitors' ? 'E_VISITOR_NOT_FOUND' : 'E_FEEDBACK_NOT_FOUND',
      })
    }
    if (method === 'DELETE') {
      if (kind === 'visitors') this.visitors = this.visitors.filter((one) => !isIt(one))
      else this.notes = this.notes.filter((one) => !isIt(one))
      return new Response(null, { status: 204 })
    }
    const { state } = JSON.parse(String(body)) as { state: FeedbackState }
    this.notes = this.notes.map((one) => (isIt(one) ? { ...one, state } : one))
    return json(200, this.notes.find(isIt))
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
    // Whoever knows it keeps the tree.
    this.keeper = true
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

/** Somebody who came in and said who they are, now. */
export function fakeVisitor(rest: Partial<VisitorRecord> = {}): VisitorRecord {
  const now = new Date().toISOString()
  return {
    ...{ id: 1, invitationId: 1, name: 'Brixa Solmarín', side: null },
    ...{ identity: { kind: 'person', personId: 'dad' }, createdAt: now, updatedAt: now },
    ...rest,
  }
}

/** A note that arrived now and nobody opened. */
export function fakeNote(rest: Partial<FeedbackEntry> = {}): FeedbackEntry {
  return {
    ...{ id: 1, personId: 'dad', page: 'person', text: 'Nació dos años antes.' },
    ...{ state: 'new', createdAt: new Date().toISOString(), visitor: null },
    ...rest,
  }
}

function json(status: number, body: unknown, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify(body), { status, headers })
}

function revalidated(sent: Headers, etag: string, body: unknown): Response {
  if (sent.get('If-None-Match') === etag) return new Response(null, { status: 304 })
  return json(200, body, { ETag: etag })
}
