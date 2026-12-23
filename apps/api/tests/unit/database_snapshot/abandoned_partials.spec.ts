import { test } from '@japa/runner'
import { abandonedPartials, partialPrefix } from '#domain/database_snapshot/abandoned_partials'

const NOW = new Date('2026-12-23T04:00:00Z')
const hoursOld = (hours: number) =>
  `${partialPrefix(new Date(NOW.getTime() - hours * 60 * 60 * 1000))}aB3xYz`

test.group('Abandoned partial snapshots', () => {
  test('test_a_partial_snapshot_is_abandoned_after_a_day', ({ assert }) => {
    assert.deepEqual(abandonedPartials([hoursOld(23), hoursOld(25)], NOW), [hoursOld(25)])
  })

  test('test_nothing_else_is_an_abandoned_partial', ({ assert }) => {
    const names = [
      'monki-roots-20200101T000000Z.sqlite.gz',
      'notes.partial-aB3xYz',
      'monki-roots-20200101T000000Z.sqlite.gz.partial-',
      'monki-roots-20200101T000000Z.sqlite.gz.partial-aB3xYz.txt',
    ]

    assert.deepEqual(abandonedPartials(names, NOW), [])
  })
})
