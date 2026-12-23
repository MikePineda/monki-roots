import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

/**
 * Absolute path of the SQLite file: `DB_PATH` as is when absolute, otherwise
 * relative to the API's root. Creates its folder, because SQLite creates the
 * file but never the folder.
 */
export function sqliteFile(appRoot: string, dbPath: string): string {
  const file = resolve(appRoot, dbPath)
  mkdirSync(dirname(file), { recursive: true })
  return file
}
