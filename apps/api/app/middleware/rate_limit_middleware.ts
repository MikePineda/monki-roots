import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { RateLimiter } from '#domain/rate_limiter'
import { TreeApiError } from '#exceptions/tree_api_error'
import { requestClient } from '#services/request_client'

/**
 * Calls per minute of one address. Generous: all the people of a chat app come
 * from a few addresses of its company, and without `TRUSTED_PROXY` everybody
 * counts as one. What bounds the tables is their own limits.
 */
export const CALLS_PER_MINUTE = {
  register: 300,
  authorize: 120,
  token: 600,
  consent: 120,
  mcp: 1200,
} as const

@inject()
export default class RateLimitMiddleware {
  constructor(private readonly limiter: RateLimiter) {}

  handle(ctx: HttpContext, next: NextFn, name: keyof typeof CALLS_PER_MINUTE) {
    const wait = this.limiter.take(`${name} ${requestClient(ctx)}`, CALLS_PER_MINUTE[name])
    if (wait !== null) {
      ctx.response.header('Retry-After', wait)
      throw new TreeApiError('E_TOO_MANY_REQUESTS')
    }
    return next()
  }
}
