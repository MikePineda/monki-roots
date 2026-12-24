import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import Tree from '#models/tree'
import {
  isUnlocked,
  parseUnlockedTrees,
  UNLOCK_LIFETIME_MS,
  withoutUnlocked,
  withUnlocked,
} from '#domain/unlocked_trees'
import type { TreeKey, UnlockedTree } from '#domain/unlocked_trees'
import { Clock } from '#services/clock'
import { API_PREFIX } from '@monkiroots/shared'

export const UNLOCK_COOKIE = 'monkiroots_unlocked'

/** `httpOnly`, `secure` and `sameSite` come from config/app.ts. */
const OPTIONS = { path: API_PREFIX, maxAge: UNLOCK_LIFETIME_MS / 1000 }

/** The trees a browser may read, in one encrypted cookie. */
@inject()
export class UnlockCookie {
  constructor(private readonly clock: Clock) {}

  has({ request }: HttpContext, tree: Tree): boolean {
    return isUnlocked(this.#read(request), keyOf(tree), this.clock.now().getTime())
  }

  /** The trees this browser may read, by name. */
  async trees(ctx: HttpContext): Promise<Tree[]> {
    const ids = this.#read(ctx.request).map(({ treeId }) => treeId)
    const trees = await Tree.query().whereIn('id', ids).orderBy('name')
    return trees.filter((tree) => this.has(ctx, tree))
  }

  add({ request, response }: HttpContext, tree: Tree): void {
    const entry = { ...keyOf(tree), issuedAt: this.clock.now().getTime() }
    response.encryptedCookie(UNLOCK_COOKIE, withUnlocked(this.#read(request), entry), OPTIONS)
  }

  remove({ request, response }: HttpContext, tree: Tree): void {
    const remaining = withoutUnlocked(this.#read(request), tree.id)
    if (remaining.length === 0) response.clearCookie(UNLOCK_COOKIE, OPTIONS)
    else response.encryptedCookie(UNLOCK_COOKIE, remaining, OPTIONS)
  }

  /** A cookie that does not decrypt reads as `null`, so as no tree at all. */
  #read(request: HttpContext['request']): UnlockedTree[] {
    return parseUnlockedTrees(request.encryptedCookie(UNLOCK_COOKIE))
  }
}

function keyOf(tree: Tree): TreeKey {
  return { treeId: tree.id, generation: tree.passphraseGeneration }
}
