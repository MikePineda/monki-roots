import env from '#start/env'
import app from '@adonisjs/core/services/app'
import { defineConfig, syncDestination, targets } from '@adonisjs/core/logger'
import { LOG_REDACTION } from '#services/log_redaction'
import { redactLogArguments } from '#services/redact_secrets'

/** pino JSON to stdout in production; pretty and synchronous elsewhere. */
const loggerConfig = defineConfig({
  default: 'app',

  loggers: {
    app: {
      enabled: true,
      name: 'monki-roots',
      level: env.get('LOG_LEVEL'),
      redact: LOG_REDACTION,
      // Tokens and codes, wherever they stand: also inside an address or an error.
      hooks: { logMethod: redactLogArguments },
      destination: !app.inProduction ? await syncDestination() : undefined,
      transport: {
        targets: [targets.file({ destination: 1 })],
      },
    },
  },
})

export default loggerConfig

declare module '@adonisjs/core/types' {
  export interface LoggersList extends InferLoggers<typeof loggerConfig> {}
}
