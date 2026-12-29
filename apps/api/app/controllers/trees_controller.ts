import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import type { TreeSummary } from '@monkiroots/shared'
import Tree from '#models/tree'
import { TreeApiError } from '#exceptions/tree_api_error'
import { summarizeTree } from '#services/tree_summary'
import { UnlockCookie } from '#services/unlock_cookie'

/** What the door of a tree says: its name, and whether this browser has the key. */
@inject()
export default class TreesController {
  constructor(private readonly cookie: UnlockCookie) {}

  async show(ctx: HttpContext): Promise<TreeSummary> {
    ctx.response.header('Cache-Control', 'no-store')
    const tree = await Tree.findBy('slug', ctx.params.slug)
    if (tree === null) throw new TreeApiError('E_TREE_NOT_FOUND')
    return summarizeTree(tree, await this.cookie.session(ctx, tree))
  }
}
