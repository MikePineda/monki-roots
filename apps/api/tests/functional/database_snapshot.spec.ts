import { test } from '@japa/runner'
import { chmodSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { open } from 'node:fs/promises'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import Database from 'better-sqlite3'
import { snapshotFileName } from '#domain/database_snapshot/snapshot_file_name'
import { Clock } from '#services/clock'
import { DatabaseSnapshotter } from '#services/database_snapshotter'
import { DiskSpace } from '#services/disk_space'
import { DatabaseFolder, PERSON_NAME, TREE_NAME } from '#tests/support/database_folder'
import { PairWriter } from '#tests/support/pair_writer'

const NOW = new Date('2026-12-23T04:05:06Z')
const DAY = 24 * 60 * 60 * 1000
const modeOf = (path: string) => (statSync(path).mode & 0o777).toString(8)
const daysOld = (days: number) => snapshotFileName(new Date(NOW.getTime() - days * DAY))

class FixedClock extends Clock {
  override now() {
    return NOW
  }
}

class FixedDiskSpace extends DiskSpace {
  constructor(readonly bytes: number) {
    super()
  }
  override async free() {
    return this.bytes
  }
}

test.group('Database snapshots', (group) => {
  let folder: DatabaseFolder

  group.each.setup(() => {
    folder = new DatabaseFolder()
    return () => folder.remove()
  })

  const take = (settings = {}, disk = new DiskSpace()) =>
    new DatabaseSnapshotter(new FixedClock(), disk).take({
      database: folder.database,
      folder: folder.backups,
      keepDays: 14,
      ...settings,
    })
  /** The database inside a snapshot, open. */
  const reopen = (name: string) => {
    const file = join(folder.path, 'reopened.sqlite')
    writeFileSync(file, gunzipSync(readFileSync(join(folder.backups, name))))
    return new Database(file, { readonly: true })
  }
  const putFile = (name: string) => {
    mkdirSync(folder.backups, { recursive: true })
    writeFileSync(join(folder.backups, name), 'x')
  }

  test('test_a_snapshot_is_a_consistent_copy_taken_while_writes_continue', async ({ assert }) => {
    for (const table of ['lefts', 'rights']) {
      folder.connection.exec(`create table ${table} (id integer primary key, noise blob)`)
    }
    const writer = await PairWriter.start(folder.database)
    const before = writer.written
    const { file } = await take().finally(() => writer.stop())
    const after = writer.written

    const copy = reopen(file)
    const count = (table: string) =>
      copy.prepare(`select count(*) from ${table}`).pluck().get() as number
    assert.equal(copy.pragma('integrity_check', { simple: true }), 'ok')
    assert.equal(count('lefts'), count('rights'))
    assert.isAtLeast(count('lefts'), before)
    assert.isBelow(count('lefts'), after)
    copy.close()
  })

  test('test_a_snapshot_leaves_out_an_import_that_has_not_finished', async ({ assert }) => {
    folder.addTree('glim')
    folder.connection.exec('begin immediate')
    folder.addTree('half')

    const { file } = await take()

    folder.connection.exec('commit')
    const copy = reopen(file)
    assert.deepEqual(copy.prepare('select slug from trees').pluck().all(), ['glim'])
    copy.close()
  })

  test('test_a_snapshot_passes_the_integrity_check_and_reopens', async ({ assert }) => {
    folder.addTree('glim')

    const report = await take()

    assert.equal(report.file, 'monki-roots-20261223T040506Z.sqlite.gz')
    assert.equal(report.bytes, statSync(join(folder.backups, report.file)).size)
    assert.containsSubset(report, { kept: 1, removed: 0 })
    assert.deepEqual(folder.backupNames, [report.file])
    const copy = reopen(report.file)
    assert.equal(copy.pragma('integrity_check', { simple: true }), 'ok')
    assert.equal(copy.prepare('select name from trees').pluck().get(), TREE_NAME)
    copy.close()
  })

  test('test_a_failed_snapshot_leaves_no_partial_file', async ({ assert }) => {
    folder.breakARow()

    await assert.rejects(() => take(), /The database is damaged/)

    assert.deepEqual(folder.backupNames, [])
    const { status, stdout, stderr } = folder.ace(['db:snapshot'])
    assert.equal(status, 1)
    assert.include(stdout + stderr, 'E_DAMAGED_DATABASE')
    assert.deepEqual(folder.backupNames, [])
  })

  test('test_a_copy_that_stops_half_way_leaves_no_partial_file', async ({ assert }) => {
    folder.connection.exec('create table noise (id integer primary key, bytes blob)')
    const add = folder.connection.prepare('insert into noise (bytes) values (randomblob(900))')
    for (let row = 0; row < 4000; row++) add.run()
    folder.connection.pragma('wal_checkpoint(TRUNCATE)')
    const page = 4096
    const middle = Math.floor(statSync(folder.database).size / page / 2) * page
    const file = await open(folder.database, 'r+')
    await file.write(Buffer.alloc(page, 0xff), 0, page, middle)
    await file.close()

    await assert.rejects(() => take(), /The database is damaged/)

    assert.deepEqual(folder.backupNames, [])
  })

  test('test_snapshot_files_are_owner_only', ({ assert }) => {
    mkdirSync(folder.backups)
    chmodSync(folder.backups, 0o755)

    const { status, stderr } = folder.ace(['db:snapshot'])

    assert.equal(status, 0, stderr)
    assert.equal(modeOf(folder.backups), '700')
    const names = folder.backupNames
    assert.lengthOf(names, 1)
    assert.equal(modeOf(join(folder.backups, names[0])), '600')
  })

  test('test_old_snapshots_are_pruned_but_the_newest_three_stay', async ({ assert }) => {
    for (const days of [15, 20, 30, 40]) putFile(daysOld(days))

    const first = await take()

    assert.containsSubset(first, { kept: 3, removed: 2 })
    assert.sameMembers(folder.backupNames, [first.file, daysOld(15), daysOld(20)])

    for (const days of [1, 2]) putFile(daysOld(days))
    assert.containsSubset(await take(), { kept: 3, removed: 2 })
    assert.sameMembers(folder.backupNames, [first.file, daysOld(1), daysOld(2)])
  })

  test('test_foreign_files_in_the_backup_folder_are_never_deleted', async ({ assert }) => {
    const foreign = [
      'notes.txt',
      'monki-roots-20200101T000000Z.sqlite',
      'monki-roots-before-upgrade.sqlite.gz',
      'other-20200101T000000Z.sqlite.gz',
      '.monki-roots.partial-abcdef',
    ]
    for (const name of foreign) putFile(name)
    mkdirSync(join(folder.backups, daysOld(900)))
    for (const days of [100, 200, 300, 400]) putFile(daysOld(days))

    await take()

    for (const name of [...foreign, daysOld(900)]) assert.include(folder.backupNames, name)
    assert.notInclude(folder.backupNames, daysOld(300))
  })

  test('test_what_a_killed_snapshot_left_is_removed_a_day_later', async ({ assert }) => {
    const [old, recent] = [2, 0].map((days) => `${daysOld(days)}.partial-aB3xYz`)
    for (const name of [old, recent]) mkdirSync(join(folder.backups, name), { recursive: true })
    writeFileSync(join(folder.backups, old, 'copy.sqlite'), 'x')

    const { file } = await take()

    // The recent one may belong to a snapshot that is still running.
    assert.sameMembers(folder.backupNames, [file, recent])
  })

  test('test_snapshot_refuses_without_enough_free_space', async ({ assert }) => {
    const wal = `${folder.database}-wal`
    folder.addTree('glim')
    const size = statSync(folder.database).size + statSync(wal).size

    await assert.rejects(() => take({}, new FixedDiskSpace(size * 2 - 1)), /not enough free space/)
    assert.deepEqual(folder.backupNames, [])

    const { file } = await take({}, new FixedDiskSpace(size * 2))
    assert.deepEqual(folder.backupNames, [file])
  })

  test('test_snapshot_refuses_a_backup_folder_that_is_a_file', async ({ assert }) => {
    const bytes = readFileSync(folder.database)

    await assert.rejects(() => take({ folder: folder.database }), /is the database file/)
    await assert.rejects(() => take({ folder: join(folder.database, 'x') }), /cannot be used/)

    assert.isTrue(readFileSync(folder.database).equals(bytes))
  })

  test('test_snapshot_refuses_when_there_is_no_database', async ({ assert }) => {
    const missing = join(folder.path, 'missing.sqlite')

    await assert.rejects(() => take({ database: missing }), /There is no database/)

    assert.isFalse(existsSync(missing))
  })

  test('test_snapshot_output_names_no_tree_and_no_person', ({ assert }) => {
    folder.addTree('glim')

    const taken = folder.ace(['db:snapshot'])
    assert.equal(taken.status, 0, taken.stderr)
    const [name] = folder.backupNames
    const verified = folder.ace(['db:verify-snapshot', join(folder.backups, name)])
    assert.equal(verified.status, 0, verified.stderr)

    const lines = taken.stdout.trim().split('\n')
    assert.lengthOf(lines, 1)
    assert.include(lines[0], name)
    assert.match(lines[0], /: \d+ bytes in \d+\.\d s, 1 kept, 0 removed/)
    const printed = [taken, verified].map(({ stdout, stderr }) => stdout + stderr).join('\n')
    for (const secret of ['glim', TREE_NAME, PERSON_NAME]) assert.notInclude(printed, secret)
  })

  test('test_the_backup_folder_can_be_configured', ({ assert }) => {
    const elsewhere = join(folder.path, 'elsewhere/nightly')
    mkdirSync(elsewhere, { recursive: true })
    for (const year of [2001, 2002, 2003]) {
      writeFileSync(join(elsewhere, `monki-roots-${year}0101T000000Z.sqlite.gz`), 'x')
    }

    const { status, stdout, stderr } = folder.ace(['db:snapshot'], {
      BACKUP_DIR: elsewhere,
      BACKUP_KEEP_DAYS: '36500',
    })

    assert.equal(status, 0, stderr)
    assert.include(stdout, '4 kept, 0 removed')
    assert.isFalse(existsSync(folder.backups))
    assert.equal(modeOf(elsewhere), '700')
  })
})
