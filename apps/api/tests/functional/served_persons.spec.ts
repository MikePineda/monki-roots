import { test } from '@japa/runner'
import { smallTree } from '@monkiroots/shared/testing'
import { TreeFactory } from '#database/factories/tree_factory'
import Snapshot from '#models/snapshot'
import { ServedPersons } from '#services/served_persons'
import { TreeFiles } from '#tests/support/tree_files'

test.group('Served persons', () => {
  test('test_only_the_last_four_snapshots_used_stay_in_memory', async ({ assert, cleanup }) => {
    const files = await TreeFiles.create()
    cleanup(() => files.remove())
    const snapshots: Snapshot[] = []
    for (const id of ['a', 'b', 'c', 'd', 'e']) {
      const tree = await TreeFactory.merge({ rootPersonId: id }).create()
      await files.import(tree, smallTree({ [id]: {} }))
      snapshots.push(await Snapshot.findOrFail(tree.currentSnapshotId))
    }
    const [a, b, c, d, e] = snapshots
    const persons = new ServedPersons()
    // `a` again before the fifth, so `b` is the one used longest ago.
    for (const snapshot of [a, b, c, d, a, e]) await persons.of(snapshot)

    // From here on, only what is in memory can answer.
    await Snapshot.query().delete()

    for (const [snapshot, id] of [
      [a, 'a'],
      [c, 'c'],
      [d, 'd'],
      [e, 'e'],
    ] as const) {
      assert.deepEqual([...(await persons.of(snapshot))], [[id, false]])
    }
    await assert.rejects(() => persons.of(b))
  })

  test('test_a_failed_read_is_not_remembered', async ({ assert, cleanup }) => {
    const files = await TreeFiles.create()
    cleanup(() => files.remove())
    const tree = await TreeFactory.merge({ rootPersonId: 'a' }).create()
    await files.import(tree, smallTree({ a: {} }))
    const snapshot = await Snapshot.findOrFail(tree.currentSnapshotId)
    const persons = new ServedPersons()
    const { id } = snapshot
    await assert.rejects(() => persons.of(snapshot.merge({ id: 0 })))

    const read = await persons.of(snapshot.merge({ id }))

    assert.equal(read.size, 1)
  })
})
