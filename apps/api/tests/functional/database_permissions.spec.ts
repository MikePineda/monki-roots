import { test } from '@japa/runner'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import app from '@adonisjs/core/services/app'
import Database from 'better-sqlite3'
import { sqliteFile } from '#services/sqlite_file'

const modeOf = (path: string) => (statSync(path).mode & 0o777).toString(8)

test.group('Database permissions', (group) => {
  let folder: string

  group.each.setup(() => {
    folder = mkdtempSync(join(tmpdir(), 'monkiroots-permissions-'))
    return () => rmSync(folder, { recursive: true, force: true })
  })

  test('test_the_database_and_its_sidecar_files_are_owner_only', ({ assert, cleanup }) => {
    const file = join(folder, 'data/tree.sqlite')
    // The usual umask, which the command inherits, whatever the one of this process is.
    const umask = process.umask(0o022)
    cleanup(() => void process.umask(umask))
    const { status, stderr } = spawnSync(process.execPath, ['ace.js', 'migration:run', '--force'], {
      cwd: app.makePath(),
      env: { ...process.env, DB_PATH: file },
      encoding: 'utf8',
    })
    assert.equal(status, 0, stderr)
    const database = new Database(file)
    cleanup(() => void database.close())
    database.pragma('journal_mode = WAL')
    database.exec('create table fizz (id integer)')

    assert.equal(modeOf(join(folder, 'data')), '700')
    for (const suffix of ['', '-wal', '-shm']) assert.equal(modeOf(file + suffix), '600', suffix)
  })

  test('test_a_database_from_an_older_version_becomes_owner_only', ({ assert }) => {
    const file = join(folder, 'tree.sqlite')
    for (const suffix of ['', '-wal']) {
      writeFileSync(file + suffix, '')
      chmodSync(file + suffix, 0o644)
    }

    sqliteFile(folder, 'tree.sqlite')

    assert.equal(modeOf(file), '600')
    assert.equal(modeOf(`${file}-wal`), '600')
  })
})
