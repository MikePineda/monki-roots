import db from '@adonisjs/lucid/services/db'

/**
 * Answers "can the app query its database right now?" for the health check.
 * A class (not a function) so tests can swap it in the container.
 */
export class DatabasePing {
  /** True when `select 1` succeeds within the timeout. Never throws. */
  async isReachable(connection = db.primaryConnectionName, timeoutMs = 2000): Promise<boolean> {
    let timer: NodeJS.Timeout | undefined
    // A query waits here when a long transaction holds the only connection.
    const timeout = new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), timeoutMs)
    })
    try {
      const query = db.connection(connection).rawQuery('select 1')
      return await Promise.race([
        query.then(
          () => true,
          () => false
        ),
        timeout,
      ])
    } catch {
      return false
    } finally {
      clearTimeout(timer)
    }
  }
}
