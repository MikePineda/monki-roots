import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import Tree from '#models/tree'
import {
  cookieEntries,
  parseUnlockedTrees,
  UNLOCK_LIFETIME_MS,
  unlockedEntry,
  withoutUnlocked,
  withUnlocked,
} from '#domain/unlocked_trees'
import type { TreeKey, UnlockedTree } from '#domain/unlocked_trees'
import { randomBytes } from 'node:crypto'
import { sessionKey } from '#domain/session_key'
import type { SessionOrigin } from '#domain/tree_keeper'
import { Clock } from '#services/clock'
import { InvitationRegistry } from '#services/invitation_registry'
import { API_PREFIX } from '@monkiroots/shared'

export const UNLOCK_COOKIE = 'monkiroots_unlocked'

/** `httpOnly`, `secure` and `sameSite` come from config/app.ts. */
const OPTIONS = { path: API_PREFIX, maxAge: UNLOCK_LIFETIME_MS / 1000 }

/** How a browser got into a tree. */
export interface TreeSession extends SessionOrigin {
  /** What this session is called in the counts of an hour and next to what its visitor said. */
  key: string
}

/**
 * The trees a browser may read, in one encrypted cookie. `session` is the one place
 * that says whether a request is let into a tree: every route asks it, directly or
 * through `has`.
 */
@inject()
export class UnlockCookie {
  constructor(
    private readonly clock: Clock,
    private readonly invitations: InvitationRegistry
  ) {}

  /**
   * `null` for a browser that may not read the tree. An entry of the cookie opens it
   * while it is young enough and of the current passphrase; one that came from an
   * invitation, besides, only while nobody withdrew that invitation.
   */
  async session({ request }: HttpContext, tree: Tree): Promise<TreeSession | null> {
    const entry = unlockedEntry(this.#read(request), keyOf(tree), this.clock.now().getTime())
    if (entry === null) return null
    const { invitationId = null } = entry
    if (invitationId !== null && !(await this.invitations.keepsOpen(invitationId, tree))) {
      return null
    }
    return { invitationId, key: sessionKey(entry) }
  }

  async has(ctx: HttpContext, tree: Tree): Promise<boolean> {
    return (await this.session(ctx, tree)) !== null
  }

  /**
   * The trees this browser opened with their passphrase, by name. Those it entered
   * with an invitation are left out: it is for what only the passphrase may decide.
   */
  async treesOpenedWithThePassphrase(ctx: HttpContext): Promise<Tree[]> {
    const ids = this.#read(ctx.request).map(({ treeId }) => treeId)
    const trees = await Tree.query().whereIn('id', ids).orderBy('name')
    const opened: Tree[] = []
    for (const tree of trees) {
      if (await this.hasThePassphrase(ctx, tree)) opened.push(tree)
    }
    return opened
  }

  /** Whether this browser opened the tree with its passphrase, and not with an invitation. */
  async hasThePassphrase(ctx: HttpContext, tree: Tree): Promise<boolean> {
    const session = await this.session(ctx, tree)
    return session !== null && session.invitationId === null
  }

  /** Opens the tree for this browser, with the passphrase or with that invitation: a new session. */
  add(ctx: HttpContext, tree: Tree, invitationId: number | null = null): TreeSession {
    const entry: UnlockedTree = {
      ...keyOf(tree),
      issuedAt: this.clock.now().getTime(),
      ...(invitationId !== null && { invitationId }),
      sid: randomBytes(16).toString('base64url'),
    }
    this.#write(ctx.response, withUnlocked(this.#read(ctx.request), entry))
    return { invitationId, key: sessionKey(entry) }
  }

  remove({ request, response }: HttpContext, tree: Tree): void {
    const remaining = withoutUnlocked(this.#read(request), tree.id)
    if (remaining.length === 0) response.clearCookie(UNLOCK_COOKIE, OPTIONS)
    else this.#write(response, remaining)
  }

  #write(response: HttpContext['response'], unlocked: UnlockedTree[]): void {
    response.encryptedCookie(UNLOCK_COOKIE, cookieEntries(unlocked), OPTIONS)
  }

  /** A cookie that does not decrypt reads as `null`, so as no tree at all. */
  #read(request: HttpContext['request']): UnlockedTree[] {
    return parseUnlockedTrees(request.encryptedCookie(UNLOCK_COOKIE))
  }
}

function keyOf(tree: Tree): TreeKey {
  return { treeId: tree.id, generation: tree.passphraseGeneration }
}
