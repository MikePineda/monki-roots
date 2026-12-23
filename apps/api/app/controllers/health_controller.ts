import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import type { DegradedHealthReport, HealthReport } from '@monkiroots/shared'
import { currentBuildInfo } from '#services/build_info'
import { DatabasePing } from '#services/database_ping'

/**
 * Probe for the container healthcheck, uptime monitors and the post-deploy
 * smoke. Public on purpose, so it exposes no paths, messages or process
 * details (those go to the logs).
 */
@inject()
export default class HealthController {
  constructor(private readonly database: DatabasePing) {}

  async show({ response, logger }: HttpContext): Promise<HealthReport | DegradedHealthReport> {
    response.header('Cache-Control', 'no-store')
    if (!(await this.database.isReachable())) {
      logger.error('health check failed: database unreachable')
      response.status(503)
      return { status: 'degraded' }
    }
    const { version, sha } = await currentBuildInfo()
    return { status: 'ok', version, sha }
  }
}
