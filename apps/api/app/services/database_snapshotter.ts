import { createReadStream, createWriteStream } from 'node:fs'
import { chmod, mkdir, mkdtemp, readdir, rename, rm, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { createGzip } from 'node:zlib'
import { inject } from '@adonisjs/core'
import Database from 'better-sqlite3'
import { abandonedPartials, partialPrefix } from '#domain/database_snapshot/abandoned_partials'
import { snapshotFileName, snapshotTakenAt } from '#domain/database_snapshot/snapshot_file_name'
import { expiredSnapshots } from '#domain/database_snapshot/snapshot_retention'
import { TreeOperationError } from '#domain/tree_operation_error'
import { Clock } from '#services/clock'
import { DiskSpace } from '#services/disk_space'
import { isDamage, isIntact } from '#services/sqlite_integrity'

export interface SnapshotSettings {
  /** Absolute path of the SQLite file. */
  database: string
  /** Absolute path of the folder that keeps the snapshots. */
  folder: string
  keepDays: number
}

export interface SnapshotReport {
  file: string
  bytes: number
  seconds: number
  kept: number
  removed: number
}

/** Writes a consistent, compressed copy of the database while others use it. */
@inject()
export class DatabaseSnapshotter {
  constructor(
    private readonly clock: Clock,
    private readonly disk: DiskSpace
  ) {}

  async take({ database, folder, keepDays }: SnapshotSettings): Promise<SnapshotReport> {
    const startedAt = this.clock.now()
    await prepareFolder(folder, database)
    const abandoned = abandonedPartials(await namesIn(folder, 'folders'), startedAt)
    await removeAll(folder, abandoned)
    await this.#requireSpace(folder, database)

    const file = snapshotFileName(startedAt)
    // Everything happens in a folder of its own, on the same volume, so that the
    // last step is a rename and a failure leaves one thing to delete.
    const partial = await mkdtemp(join(folder, partialPrefix(startedAt)))
    try {
      const copy = join(partial, 'copy.sqlite')
      copyDatabase(database, copy)
      const compressed = join(partial, 'copy.sqlite.gz')
      await pipeline(
        createReadStream(copy),
        createGzip(),
        // On the disk before it gets its name.
        createWriteStream(compressed, { mode: 0o600, flush: true })
      )
      await rename(compressed, join(folder, file))
    } finally {
      await rm(partial, { recursive: true, force: true })
    }

    const names = await namesIn(folder, 'files')
    const expired = expiredSnapshots(names, startedAt, keepDays)
    await removeAll(folder, expired)
    const { size: bytes } = await stat(join(folder, file))
    return {
      file,
      bytes,
      seconds: (this.clock.now().getTime() - startedAt.getTime()) / 1000,
      kept: names.filter((name) => snapshotTakenAt(name) !== null).length - expired.length,
      removed: expired.length,
    }
  }

  /** Room for the copy and, at worst, a compressed file as large as the copy. */
  async #requireSpace(folder: string, database: string): Promise<void> {
    const needed = 2 * ((await sizeOf(database)) + (await sizeOf(`${database}-wal`)))
    if ((await this.disk.free(folder)) < needed) {
      throw new TreeOperationError(
        'E_NOT_ENOUGH_SPACE',
        `There is not enough free space for a snapshot: it needs ${needed} bytes`
      )
    }
  }
}

async function prepareFolder(folder: string, database: string): Promise<void> {
  if (resolve(folder) === resolve(database)) {
    throw new TreeOperationError(
      'E_INVALID_BACKUP_FOLDER',
      'The backup folder is the database file'
    )
  }
  if ((await sizeOf(database)) === 0) {
    throw new TreeOperationError('E_NO_DATABASE', 'There is no database to copy yet')
  }
  try {
    await mkdir(folder, { recursive: true, mode: 0o700 })
  } catch {
    throw new TreeOperationError(
      'E_INVALID_BACKUP_FOLDER',
      'The backup folder cannot be used: it is a file, or cannot be created'
    )
  }
  // One that was there already. A volume without modes is no reason to fail.
  await chmod(folder, 0o700).catch(() => {})
}

/** `VACUUM INTO` reads one state of the database and never blocks who writes to it. */
function copyDatabase(from: string, to: string): void {
  const source = new Database(from, { readonly: true })
  try {
    source.prepare('vacuum into ?').run(to)
    const copy = new Database(to, { readonly: true })
    try {
      if (!isIntact(copy)) throw damaged()
    } finally {
      copy.close()
    }
  } catch (error) {
    throw isDamage(error) ? damaged() : error
  } finally {
    source.close()
  }
}

function damaged(): TreeOperationError {
  return new TreeOperationError(
    'E_DAMAGED_DATABASE',
    'The database is damaged, so no snapshot was kept. Older snapshots are still there'
  )
}

/** 0 when there is no such file. */
async function sizeOf(path: string): Promise<number> {
  const stats = await stat(path).catch(() => undefined)
  return stats?.size ?? 0
}

async function namesIn(folder: string, kind: 'files' | 'folders'): Promise<string[]> {
  const entries = await readdir(folder, { withFileTypes: true })
  return entries
    .filter((entry) => (kind === 'files' ? entry.isFile() : entry.isDirectory()))
    .map(({ name }) => name)
}

async function removeAll(folder: string, names: string[]): Promise<void> {
  for (const name of names) await rm(join(folder, name), { recursive: true, force: true })
}
