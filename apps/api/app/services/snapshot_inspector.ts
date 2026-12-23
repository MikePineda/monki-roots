import { createReadStream, createWriteStream } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { createGunzip } from 'node:zlib'
import Database from 'better-sqlite3'
import { TreeOperationError } from '#domain/tree_operation_error'
import { isIntact } from '#services/sqlite_integrity'

const COUNTED_TABLES = ['trees', 'imports', 'snapshots'] as const

export interface SnapshotContents {
  /** The last migration that ran on it. */
  schemaVersion: string
  rowCounts: Record<(typeof COUNTED_TABLES)[number], number>
}

/** Opens a database snapshot and tells what it holds. Needs no environment. */
export async function inspectSnapshot(path: string): Promise<SnapshotContents> {
  // `mkdtemp` makes it for the owner alone.
  const folder = await mkdtemp(join(tmpdir(), 'monkiroots-verify-'))
  try {
    const file = join(folder, 'copy.sqlite')
    await gunzip(path, file)
    return readContents(file)
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}

async function gunzip(from: string, to: string): Promise<void> {
  try {
    await pipeline(createReadStream(from), createGunzip(), createWriteStream(to, { mode: 0o600 }))
  } catch (error) {
    const { code = '' } = error as NodeJS.ErrnoException
    if (code.startsWith('Z_')) throw damaged()
    if (['ENOENT', 'EACCES', 'EISDIR'].includes(code)) {
      throw new TreeOperationError('E_UNREADABLE_FILE', 'The file cannot be read')
    }
    throw error
  }
}

function readContents(file: string): SnapshotContents {
  const database = new Database(file, { readonly: true })
  try {
    if (!isIntact(database)) throw damaged()
    const tables = database.prepare("select name from sqlite_schema where type = 'table'")
    const present = new Set(tables.pluck().all())
    if (!['adonis_schema', ...COUNTED_TABLES].every((table) => present.has(table))) throw damaged()

    const migration = database
      .prepare('select name from adonis_schema order by id desc limit 1')
      .pluck()
      .get() as string | undefined
    const countOf = (table: string) =>
      database.prepare(`select count(*) from ${table}`).pluck().get() as number
    return {
      schemaVersion: migration?.split('/').at(-1) ?? 'none',
      rowCounts: {
        trees: countOf('trees'),
        imports: countOf('imports'),
        snapshots: countOf('snapshots'),
      },
    }
  } finally {
    database.close()
  }
}

function damaged(): TreeOperationError {
  return new TreeOperationError(
    'E_DAMAGED_SNAPSHOT',
    'The file is damaged, or is not a snapshot of this app'
  )
}
