import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import Snapshot from '#models/snapshot'
import Tree from '#models/tree'
import { UnlockCookie } from '#services/unlock_cookie'

export interface ServedTree {
  tree: Tree
  /** Without its payload. */
  snapshot: Snapshot
}

/** What a browser may read of the tree its address names. */
@inject()
export class UnlockedSnapshot {
  constructor(private readonly cookie: UnlockCookie) {}

  /** `null` alike for a tree that is unknown, locked or empty. */
  async find(ctx: HttpContext): Promise<ServedTree | null> {
    const tree = await Tree.findBy('slug', ctx.params.slug)
    if (tree === null || tree.currentSnapshotId === null) return null
    if (!(await this.cookie.has(ctx, tree))) return null
    const snapshot = await Snapshot.query()
      .where('id', tree.currentSnapshotId)
      .select('id', 'tree_id', 'version', 'living_policy', 'payload_sha256')
      .first()
    return snapshot === null ? null : { tree, snapshot }
  }
}
