import { test } from '@japa/runner'
import { spawnSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import app from '@adonisjs/core/services/app'
import { DatabaseFolder } from '#tests/support/database_folder'

test.group('Verify a database snapshot', (group) => {
  let folder: DatabaseFolder
  let temporary: string

  group.each.setup(() => {
    folder = new DatabaseFolder()
    temporary = join(folder.path, 'tmp')
    mkdirSync(temporary)
    return () => folder.remove()
  })

  /** The loader of TypeScript keeps files of its own there. */
  const leftBehind = () => readdirSync(temporary).filter((name) => name.startsWith('monkiroots'))
  /** The database as it is now, compressed. */
  const compressed = () => {
    folder.connection.pragma('wal_checkpoint(TRUNCATE)')
    return gzipSync(readFileSync(folder.database))
  }
  /** On another machine there is no environment and no database. */
  const verify = (path: string) => {
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      ['ace.js', 'db:verify-snapshot', path],
      {
        cwd: app.makePath(),
        env: { PATH: process.env.PATH, TMPDIR: temporary },
        encoding: 'utf8',
      }
    )
    return { status, output: stdout + stderr }
  }
  const verifyBytes = (bytes: Uint8Array) => {
    const path = join(folder.path, 'given.sqlite.gz')
    writeFileSync(path, bytes)
    return verify(path)
  }

  test('test_verify_snapshot_reports_counts_and_schema_version', ({ assert }) => {
    for (const slug of ['glim', 'fizz']) folder.addTree(slug)
    const migrations = readdirSync(app.makePath('database/migrations')).sort()

    const { status, output } = verifyBytes(compressed())

    assert.equal(status, 0, output)
    assert.include(output, 'integrity: ok')
    assert.include(output, `schema: ${migrations.at(-1)!.replace('.ts', '')}`)
    for (const table of ['trees', 'imports', 'snapshots']) assert.include(output, `${table}: 2`)
    assert.deepEqual(leftBehind(), [])
  })

  test('test_verify_snapshot_rejects_a_corrupt_file', ({ assert }) => {
    folder.addTree('glim')
    const whole = compressed()
    folder.breakARow()
    const damaged = {
      'truncated': whole.subarray(0, whole.length / 2),
      'uncompressed': readFileSync(folder.database),
      'not a database': gzipSync('Quimbo drinks fizzy tea '.repeat(100)),
      'an empty database': gzipSync(''),
      'a broken row': compressed(),
    }

    for (const [kind, bytes] of Object.entries(damaged)) {
      const { status, output } = verifyBytes(bytes)
      assert.equal(status, 1, kind)
      assert.include(output, 'E_DAMAGED_SNAPSHOT', kind)
      assert.deepEqual(leftBehind(), [], kind)
    }
  })

  test('test_verify_snapshot_reports_a_missing_file', ({ assert }) => {
    const { status, output } = verify(join(folder.path, 'missing.sqlite.gz'))

    assert.equal(status, 1)
    assert.include(output, 'E_UNREADABLE_FILE')
  })
})
