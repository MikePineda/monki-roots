/** The part of a better-sqlite3 connection this module needs. */
interface PragmaConnection {
  pragma(source: string): unknown
}

/**
 * SQLite settings that live on the connection, not in the file (except WAL):
 * - WAL: readers never block the writer, and the other way round;
 * - foreign keys are off by default in SQLite;
 * - a busy file is waited for instead of failing at once.
 */
export const SQLITE_PRAGMAS = ['journal_mode = WAL', 'foreign_keys = ON', 'busy_timeout = 5000']

/** Pool `afterCreate` hook: runs for every new connection, before its first query. */
export function applySqlitePragmas(
  connection: PragmaConnection,
  done: (error: Error | null, connection: PragmaConnection) => void
): void {
  try {
    for (const pragma of SQLITE_PRAGMAS) {
      connection.pragma(pragma)
    }
    done(null, connection)
  } catch (error) {
    done(error as Error, connection)
  }
}
