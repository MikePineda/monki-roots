import type { ApplicationService } from '@adonisjs/core/types'
import { RateLimiter } from '#domain/rate_limiter'
import { RedeemLimiter } from '#domain/redeem_limiter'
import { SessionAllowance } from '#domain/session_allowance'
import { UnlockLimiter } from '#domain/unlock_limiter'
import { ExploredTrees } from '#mcp/explored_trees'
import { ToolSlots } from '#mcp/tool_slots'
import { ServedPersons } from '#services/served_persons'

export default class AppProvider {
  constructor(protected app: ApplicationService) {}

  register() {
    // One per process, which is one per instance. A monotonic clock, so that
    // setting the system's time neither frees nor locks anybody.
    this.app.container.singleton(UnlockLimiter, () => new UnlockLimiter(() => performance.now()))
    this.app.container.singleton(RedeemLimiter, () => new RedeemLimiter(() => performance.now()))
    this.app.container.singleton(
      SessionAllowance,
      () => new SessionAllowance(() => performance.now())
    )
    this.app.container.singleton(RateLimiter, () => new RateLimiter(() => performance.now()))
    // One per process, or it would remember nothing between two requests.
    this.app.container.singleton(ServedPersons, () => new ServedPersons())
    this.app.container.singleton(ExploredTrees, () => new ExploredTrees())
    this.app.container.singleton(ToolSlots, () => new ToolSlots())
  }
}
