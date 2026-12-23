import Database from 'better-sqlite3'

/** Whether SQLite says that the file is broken, or no database at all. */
export function isDamage(error: unknown): boolean {
  return error instanceof Database.SqliteError && /^SQLITE_(CORRUPT|NOTADB)/.test(error.code)
}

/** Reads every page. The problems found are not returned: they may quote the schema. */
export function isIntact(database: Database.Database): boolean {
  try {
    return database.pragma('integrity_check', { simple: true }) === 'ok'
  } catch (error) {
    if (isDamage(error)) return false
    throw error
  }
}
