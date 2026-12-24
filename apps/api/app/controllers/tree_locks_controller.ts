import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import type { TreeSummary } from '@monkiroots/shared'
import Tree from '#models/tree'
import { TreeApiError } from '#exceptions/tree_api_error'
import { TreeRegistry } from '#services/tree_registry'
import { summarizeTree } from '#services/tree_summary'
import { UnlockAttempts } from '#services/unlock_attempts'
import { UnlockCookie } from '#services/unlock_cookie'
import { unlockTreeValidator } from '#validators/unlock_tree_validator'

/** Opens a tree with its family passphrase, and closes it. */
@inject()
export default class TreeLocksController {
  constructor(
    private readonly attempts: UnlockAttempts,
    private readonly cookie: UnlockCookie,
    private readonly registry: TreeRegistry
  ) {}

  async unlock(ctx: HttpContext): Promise<TreeSummary> {
    const { request, response, params } = ctx
    response.header('Cache-Control', 'no-store')
    const { passphrase } = await request.validateUsing(unlockTreeValidator)
    const tree = await Tree.findBy('slug', params.slug)

    const attempt = this.attempts.start(ctx, tree)
    if (tree === null) throw new TreeApiError('E_TREE_NOT_FOUND')
    if (!(await this.registry.verifyPassphrase(tree, passphrase))) {
      throw new TreeApiError('E_INVALID_PASSPHRASE')
    }

    attempt.succeeded()
    this.cookie.add(ctx, tree)
    return summarizeTree(tree, true)
  }

  /**
   * Says the same for a tree that does not exist: there is nothing to lock. The
   * browser forgets the portraits it kept too. `"cache"` is the HTTP cache only:
   * the app itself, which the service worker saved, stays.
   */
  async lock(ctx: HttpContext): Promise<void> {
    ctx.response.header('Cache-Control', 'no-store')
    ctx.response.header('Clear-Site-Data', '"cache"')
    const tree = await Tree.findBy('slug', ctx.params.slug)
    if (tree !== null) this.cookie.remove(ctx, tree)
    ctx.response.noContent()
  }
}
