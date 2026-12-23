import type { ApplicationService } from '@adonisjs/core/types'
import { UnlockLimiter } from '#domain/unlock_limiter'
import { ServedPersons } from '#services/served_persons'

export default class AppProvider {
  constructor(protected app: ApplicationService) {}

  register() {
    // One per process, which is one per instance. A monotonic clock, so that
    // setting the system's time neither frees nor locks anybody.
    this.app.container.singleton(UnlockLimiter, () => new UnlockLimiter(() => performance.now()))
    // One per process, or it would remember nothing between two requests.
    this.app.container.singleton(ServedPersons, () => new ServedPersons())
  }
}
