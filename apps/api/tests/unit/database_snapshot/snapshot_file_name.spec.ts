import { test } from '@japa/runner'
import { snapshotFileName, snapshotTakenAt } from '#domain/database_snapshot/snapshot_file_name'

test.group('Snapshot file name', () => {
  test('test_a_name_carries_its_utc_time_and_gives_it_back', ({ assert }) => {
    const takenAt = new Date('2026-12-23T04:05:06.789Z')

    const name = snapshotFileName(takenAt)

    assert.equal(name, 'monki-roots-20261223T040506Z.sqlite.gz')
    assert.deepEqual(snapshotTakenAt(name), new Date('2026-12-23T04:05:06Z'))
  })

  test('test_{$self}_is_not_a_snapshot')
    .with([
      'monki-roots.sqlite',
      'monki-roots-20261223T040506Z.sqlite',
      'monki-roots-20261223T040506Z.sqlite.gz.part',
      'old-monki-roots-20261223T040506Z.sqlite.gz',
      'monki-roots-20261332T040506Z.sqlite.gz',
      'monki-roots-20260230T040506Z.sqlite.gz',
      'monki-roots-before-upgrade.sqlite.gz',
      'monki-roots-20261223T040506Z.sqlite.gz\n',
    ])
    .run(({ assert }, name) => {
      assert.isNull(snapshotTakenAt(name))
    })
})
