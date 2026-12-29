import type { Logger } from '@adonisjs/core/logger'
import logger from '@adonisjs/core/services/logger'
import { unmaskedLogger } from '#tests/support/unmasked_logger'

/**
 * Keeps every line that the requests from now on log, exactly as it is told: what a
 * controller says and what the exception handler reports, with nothing masked. The
 * server asks the logger of the app for the one of each request. Call `stop` when
 * the test ends.
 */
export function recordRequestLog(): { lines: string[]; stop: () => void } {
  const { logger: recording, lines } = unmaskedLogger()
  const main = logger as unknown as { child?: (bindings: object) => Logger }
  main.child = (bindings) => recording.child(bindings)
  return { lines, stop: () => delete main.child }
}
