import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import type Tree from '#models/tree'
import { UnlockLimiter } from '#domain/unlock_limiter'
import { TreeApiError } from '#exceptions/tree_api_error'
import { requestClient } from '#services/request_client'

/** One count of the passphrases a client tries, wherever they are typed. */
@inject()
export class UnlockAttempts {
  constructor(private readonly limiter: UnlockLimiter) {}

  /**
   * Counts an attempt before it is checked. `tree` is `null` for an address that
   * does not exist. Throws `E_TOO_MANY_REQUESTS`. Call `succeeded` to give it back.
   */
  start(ctx: HttpContext, tree: Tree | null): { succeeded(): void } {
    const attempt = this.limiter.start(requestClient(ctx), tree?.id ?? null)
    if (attempt.allowed) return attempt
    ctx.response.header('Retry-After', attempt.retryAfterSeconds)
    throw new TreeApiError('E_TOO_MANY_REQUESTS')
  }
}
