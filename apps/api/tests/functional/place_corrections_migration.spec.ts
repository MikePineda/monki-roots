import { test } from '@japa/runner'
import { DatabaseFolder } from '#tests/support/database_folder'

test.group('The migration of the corrections of places', () => {
  test('test_it_only_adds_an_empty_table', async ({ assert, cleanup }) => {
    const folder = new DatabaseFolder()
    cleanup(() => folder.remove())
    const { connection } = folder
    const migrate = (command: string, ...flags: string[]) => {
      const { status, stdout, stderr } = folder.ace([command, '--force', ...flags])
      assert.equal(status, 0, stdout + stderr)
    }
    const schema = () =>
      connection
        .prepare("select name, sql from sqlite_master where name not like '%place_corrections%'")
        .all()
    const rows = (table: string) => connection.prepare(`select * from ${table}`).all()
    const names = connection
      .prepare('select name from adonis_schema order by id')
      .pluck()
      .all() as string[]
    const own = names.findIndex((name) => name.endsWith('_create_place_corrections_table'))
    assert.isAtLeast(own, 0)

    // Back to the version before, with a tree of that time.
    migrate('migration:rollback', `--step=${names.length - own}`)
    folder.addTree('old')
    const before = { schema: schema(), trees: rows('trees'), snapshots: rows('snapshots') }
    migrate('migration:run')
    // Only this one is judged: those that came later go back.
    const later = names.length - own - 1
    if (later > 0) migrate('migration:rollback', `--step=${later}`)

    assert.sameDeepMembers(schema(), before.schema)
    assert.deepEqual(rows('trees'), before.trees)
    assert.deepEqual(rows('snapshots'), before.snapshots)
    assert.deepEqual(rows('place_corrections'), [])

    // The version before knows nothing of the table and still writes and deletes.
    folder.addTree('new')
    const treeId = connection.prepare("select id from trees where slug = 'new'").pluck().get()
    connection
      .prepare(
        "insert into place_corrections (tree_id, place, centuries, created_at) values (?, 'Fizz', '\"all\"', '2001-01-01')"
      )
      .run(treeId)
    connection.pragma('foreign_keys = ON')
    connection.prepare('update trees set current_snapshot_id = null where id = ?').run(treeId)
    connection.prepare('delete from trees where id = ?').run(treeId)
    assert.deepEqual(rows('place_corrections'), [])
  })
})
