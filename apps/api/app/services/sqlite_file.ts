import { chmodSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

/** SQLite writes these next to the database, with the same pages in them. */
const SIDECARS = ['', '-wal', '-shm', '-journal']

/**
 * Absolute path of the SQLite file: `DB_PATH` as is when absolute, otherwise
 * relative to the API's root. Creates its folder, because SQLite creates the
 * file but never the folder. New files are owner-only by the umask of the entry
 * points; files that are there already become so here.
 */
export function sqliteFile(appRoot: string, dbPath: string): string {
  const file = resolve(appRoot, dbPath)
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  for (const suffix of SIDECARS) if (existsSync(file + suffix)) makeOwnerOnly(file + suffix)
  return file
}

function makeOwnerOnly(path: string): void {
  try {
    chmodSync(path, 0o600)
  } catch {
    // Another process removed a sidecar, or the volume has no modes. Neither is
    // a reason not to start: opening the database reports a real problem.
  }
}
