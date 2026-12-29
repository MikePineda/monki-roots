import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { SessionAllowance } from '#domain/session_allowance'
import type { Allowance } from '#domain/session_allowance'
import { keepsTheTree } from '#domain/tree_keeper'
import { TreeApiError } from '#exceptions/tree_api_error'
import Snapshot from '#models/snapshot'
import Tree from '#models/tree'
import { ServedPersons } from '#services/served_persons'
import { UnlockCookie } from '#services/unlock_cookie'
import type { TreeSession } from '#services/unlock_cookie'

export interface Inside {
  tree: Tree
  session: TreeSession
}

/** What the routes of a tree ask before they do anything: who is there, and what they may. */
@inject()
export class TreeDoor {
  constructor(
    private readonly allowance: SessionAllowance,
    private readonly cookie: UnlockCookie,
    private readonly persons: ServedPersons
  ) {}

  /** The tree and how this browser got into it. A tree it may not read is no tree. */
  async inside(ctx: HttpContext): Promise<Inside> {
    const tree = await Tree.findBy('slug', ctx.params.slug)
    const session = tree === null ? null : await this.cookie.session(ctx, tree)
    if (tree === null || session === null) throw new TreeApiError('E_TREE_NOT_FOUND')
    return { tree, session }
  }

  /**
   * The same, for whoever keeps the tree. A browser that is inside and does not keep
   * it is told so; one that is not inside gets the answer of `inside`.
   */
  async keeper(ctx: HttpContext): Promise<Inside> {
    const inside = await this.inside(ctx)
    if (!keepsTheTree(inside.session)) throw new TreeApiError('E_KEEPER_ONLY')
    return inside
  }

  /** Counts one of what a session may do in an hour, or refuses with `code` and how long to wait. */
  spend(
    ctx: HttpContext,
    what: Allowance,
    { key }: TreeSession,
    code: ConstructorParameters<typeof TreeApiError>[0]
  ): void {
    const wait = this.allowance.take(what, key)
    if (wait === null) return
    ctx.response.header('Retry-After', wait)
    throw new TreeApiError(code)
  }

  /** Whether everybody named is in what the tree serves now. Nobody is always there. */
  async serves(tree: Tree, personIds: readonly string[]): Promise<boolean> {
    if (personIds.length === 0) return true
    if (tree.currentSnapshotId === null) return false
    const snapshot = await Snapshot.query()
      .where('id', tree.currentSnapshotId)
      .select('id', 'payload_sha256')
      .first()
    if (snapshot === null) return false
    const served = await this.persons.of(snapshot)
    return personIds.every((id) => served.has(id))
  }
}
