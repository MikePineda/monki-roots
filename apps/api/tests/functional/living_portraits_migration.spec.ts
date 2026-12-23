import { test } from '@japa/runner'
import { DatabaseFolder } from '#tests/support/database_folder'

test.group('The migration of the portraits of the living', () => {
  test('test_it_only_adds_a_column_that_says_not_shown', async ({ assert, cleanup }) => {
    const folder = new DatabaseFolder()
    cleanup(() => folder.remove())
    const { connection } = folder
    const migrate = (command: string, ...flags: string[]) => {
      const { status, stdout, stderr } = folder.ace([command, '--force', ...flags])
      assert.equal(status, 0, stdout + stderr)
    }
    const columns = () => connection.prepare('select * from pragma_table_info(?)').all('trees')
    const rows = (table: string) => connection.prepare(`select * from ${table}`).all() as object[]
    const names = connection
      .prepare('select name from adonis_schema order by id')
      .pluck()
      .all() as string[]
    const own = names.findIndex((name) => name.endsWith('_add_living_portraits_to_trees'))
    assert.isAtLeast(own, 0)

    // Back to the version before, with a tree of that time.
    migrate('migration:rollback', `--step=${names.length - own}`)
    folder.addTree('old')
    const before = { columns: columns(), trees: rows('trees'), snapshots: rows('snapshots') }
    migrate('migration:run')

    const added = columns().filter(({ name }: any) => name === 'living_portraits_shown')
    assert.lengthOf(added, 1)
    assert.includeDeepMembers(columns(), before.columns)
    assert.deepEqual(rows('snapshots'), before.snapshots)
    const [old] = rows('trees')
    assert.deepInclude(old, { ...before.trees[0], living_portraits_shown: 0 })

    // The version before knows nothing of the column and still writes.
    folder.addTree('new')
    const shown = connection.prepare('select living_portraits_shown from trees').pluck().all()
    assert.deepEqual(shown, [0, 0])
  })
})
