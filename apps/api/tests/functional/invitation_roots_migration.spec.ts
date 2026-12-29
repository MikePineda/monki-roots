import { test } from '@japa/runner'
import { DatabaseFolder } from '#tests/support/database_folder'

test.group('The migration of the roots of links', () => {
  test('test_it_only_adds_a_column_and_gives_every_link_of_a_guest_its_root', async ({
    assert,
    cleanup,
  }) => {
    const folder = new DatabaseFolder()
    cleanup(() => folder.remove())
    const { connection } = folder
    const migrate = (command: string, ...flags: string[]) => {
      const { status, stdout, stderr } = folder.ace([command, '--force', ...flags])
      assert.equal(status, 0, stdout + stderr)
    }
    const columns = () =>
      connection.prepare('select * from pragma_table_info(?)').all('tree_invitations') as {
        name: string
        notnull: number
      }[]
    const names = connection
      .prepare('select name from adonis_schema order by id')
      .pluck()
      .all() as string[]
    const own = names.findIndex((name) => name.endsWith('_add_root_to_tree_invitations'))
    assert.isAtLeast(own, 0)
    /** A link as the version before wrote it, and its number. */
    const link = (tree: number | bigint, parent: number | bigint | null) =>
      connection
        .prepare(
          `insert into tree_invitations (tree_id, secret_hash, passphrase_generation,
             maker_key_hash, parent_invitation_id, max_uses, expires_at, created_at)
           values (?, hex(randomblob(32)), 'aa', 'device', ?, 50, 2, 1)`
        )
        .run(tree, parent).lastInsertRowid
    const treeOf = (slug: string) =>
      connection.prepare('select id from trees where slug = ?').pluck().get(slug) as number

    // Back to the version before, with the links of that time: two lines and another tree.
    migrate('migration:rollback', `--step=${names.length - own}`)
    folder.addTree('old')
    folder.addTree('other')
    const [old, other] = [treeOf('old'), treeOf('other')]
    const first = link(old, null)
    const below = link(old, first)
    const deeper = link(old, below)
    const deepest = link(old, deeper)
    const second = link(old, null)
    const ofSecond = link(old, second)
    const elsewhere = link(other, null)
    const ofElsewhere = link(other, elsewhere)
    const before = {
      columns: columns(),
      links: connection.prepare('select * from tree_invitations order by id').all(),
    }
    migrate('migration:run')

    assert.includeDeepMembers(columns(), before.columns)
    const known = before.columns.map(({ name }) => name)
    const added = columns().filter(({ name }) => !known.includes(name))
    assert.deepEqual(
      added.map(({ name, notnull }) => ({ name, notnull })),
      [{ name: 'root_invitation_id', notnull: 0 }]
    )
    const after = connection.prepare('select * from tree_invitations order by id').all() as any[]
    assert.deepEqual(
      after.map(({ root_invitation_id: root, ...rest }) => rest),
      before.links
    )
    const rootOf = new Map(after.map(({ id, root_invitation_id: root }) => [BigInt(id), root]))
    for (const made of [first, second, elsewhere]) assert.isNull(rootOf.get(BigInt(made)))
    for (const made of [below, deeper, deepest]) {
      assert.equal(rootOf.get(BigInt(made)), Number(first))
    }
    assert.equal(rootOf.get(BigInt(ofSecond)), Number(second))
    assert.equal(rootOf.get(BigInt(ofElsewhere)), Number(elsewhere))

    // The version before knows nothing of the column and still writes.
    const late = link(old, below)
    const root = connection
      .prepare('select root_invitation_id from tree_invitations where id = ?')
      .pluck()
      .get(late)
    assert.isNull(root)
  })
})
