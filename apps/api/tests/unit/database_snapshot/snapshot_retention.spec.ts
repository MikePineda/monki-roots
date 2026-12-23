import { test } from '@japa/runner'
import { snapshotFileName } from '#domain/database_snapshot/snapshot_file_name'
import { expiredSnapshots } from '#domain/database_snapshot/snapshot_retention'

const NOW = new Date('2026-12-23T04:00:00Z')
const DAY = 24 * 60 * 60 * 1000
const daysOld = (days: number) => snapshotFileName(new Date(NOW.getTime() - days * DAY))

test.group('Snapshot retention', () => {
  test('test_snapshots_older_than_the_limit_expire', ({ assert }) => {
    const names = [20, 0, 15, 1, 14, 2].map(daysOld)

    assert.deepEqual(expiredSnapshots(names, NOW, 14), [daysOld(15), daysOld(20)])
  })

  test('test_the_newest_three_never_expire', ({ assert }) => {
    const names = [100, 400, 200, 300].map(daysOld)

    assert.deepEqual(expiredSnapshots(names, NOW, 14), [daysOld(400)])
    assert.deepEqual(expiredSnapshots(names.slice(0, 3), NOW, 14), [])
  })

  test('test_other_files_neither_expire_nor_count_as_snapshots', ({ assert }) => {
    const names = ['notes.txt', 'monki-roots.sqlite', ...[100, 200, 300].map(daysOld)]

    assert.deepEqual(expiredSnapshots(names, NOW, 14), [])
  })
})
