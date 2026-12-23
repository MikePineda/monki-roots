import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import app from '@adonisjs/core/services/app'
import Database from 'better-sqlite3'
import env from '#start/env'

export const TREE_NAME = 'The Glimworths of Fizzlemoor'
export const PERSON_NAME = 'Zelpha Glimworth'

/**
 * A database outside the transaction of the test, migrated like the one of the
 * suite, with a folder of its own. Call `remove` when the test ends.
 */
export class DatabaseFolder {
  readonly path = mkdtempSync(join(tmpdir(), 'monkiroots-backup-'))
  readonly database = join(this.path, 'monki-roots.sqlite')
  readonly backups = join(this.path, 'backups')
  readonly connection: Database.Database

  constructor() {
    const migrated = new Database(env.get('DB_PATH'), { readonly: true })
    migrated.prepare('vacuum into ?').run(this.database)
    migrated.close()
    this.connection = new Database(this.database)
    this.connection.pragma('journal_mode = WAL')
  }

  /** A tree with one import and one served snapshot. */
  addTree(slug: string): void {
    const now = '2026-12-23T00:00:00.000+00:00'
    const { lastInsertRowid: tree } = this.connection
      .prepare(
        `insert into trees (slug, name, root_person_id, passphrase_hash, created_at, updated_at)
         values (?, ?, 'S000001', 'hash', ?, ?)`
      )
      .run(slug, TREE_NAME, now, now)
    const { lastInsertRowid: imported } = this.connection
      .prepare(
        `insert into imports (tree_id, source_format, file_sha256, person_count, stats_json,
           warnings_json, source_payload, created_at)
         values (?, 'tree_pack', 'sha', 1, '{}', ?, ?, ?)`
      )
      .run(tree, JSON.stringify([PERSON_NAME]), Buffer.from(PERSON_NAME), now)
    this.connection
      .prepare(
        `insert into snapshots (tree_id, import_id, version, living_policy, payload_br,
           payload_sha256, person_count, raw_bytes, created_at)
         values (?, ?, 1, 'full', ?, 'sha', 1, 1, ?)`
      )
      .run(tree, imported, Buffer.from(PERSON_NAME), now)
  }

  /** A column that must not be null holds one: the pages are fine, the rows are not. */
  breakARow(): void {
    // In capitals below: VACUUM skips a schema entry that does not start with CREATE.
    this.connection.exec('create table fizz (id integer primary key, drink text)')
    this.connection.exec('insert into fizz values (1, null)')
    this.connection.unsafeMode()
    this.connection.pragma('writable_schema = ON')
    this.connection.exec(
      `update sqlite_schema set sql = 'CREATE TABLE fizz (id integer primary key, drink text not null)'
       where name = 'fizz'`
    )
    this.connection.pragma('writable_schema = RESET')
  }

  /** Everything in the backup folder, hidden files included. */
  get backupNames(): string[] {
    return readdirSync(this.backups).sort()
  }

  /** Runs `node ace …` against this database, as another process with the usual umask. */
  ace(argv: string[], variables: Record<string, string> = {}) {
    const umask = process.umask(0o022)
    try {
      return spawnSync(process.execPath, ['ace.js', ...argv], {
        cwd: app.makePath(),
        env: { ...process.env, DB_PATH: this.database, ...variables },
        encoding: 'utf8',
      })
    } finally {
      process.umask(umask)
    }
  }

  remove(): void {
    this.connection.close()
    rmSync(this.path, { recursive: true, force: true })
  }
}
