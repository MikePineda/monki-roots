import { test } from '@japa/runner'
import { DatabaseFolder } from '#tests/support/database_folder'

test.group('The migration of the link of a note', () => {
  test('test_it_only_adds_a_column_and_reads_the_link_from_what_the_sender_said', async ({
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
      connection.prepare('select * from pragma_table_info(?)').all('tree_feedback')
    const names = connection
      .prepare('select name from adonis_schema order by id')
      .pluck()
      .all() as string[]
    const own = names.findIndex((name) => name.endsWith('_add_invitation_to_tree_feedback'))
    assert.isAtLeast(own, 0)
    const insert = (sql: string, ...values: unknown[]) =>
      connection.prepare(sql).run(...values).lastInsertRowid
    const note = (tree: unknown, session: string) =>
      insert(
        `insert into tree_feedback (tree_id, session_key, text, created_at) values (?, ?, 'x', 1)`,
        tree,
        session
      )
    const visitor = (tree: unknown, session: string, invitation: unknown) =>
      insert(
        `insert into tree_visitors (tree_id, session_key, invitation_id, identity_kind,
           created_at, updated_at) values (?, ?, ?, 'other', 1, 1)`,
        tree,
        session,
        invitation
      )

    // Back to the version before, with the notes of that time.
    migrate('migration:rollback', `--step=${names.length - own}`)
    folder.addTree('old')
    folder.addTree('other')
    const [old, other] = connection.prepare('select id from trees order by id').pluck().all()
    const link = insert(
      `insert into tree_invitations (tree_id, secret_hash, passphrase_generation,
         maker_key_hash, max_uses, expires_at, created_at) values (?, 'hash', 'aa', 'device', 50, 2, 1)`,
      old
    )
    visitor(old, 'came-with-a-link', link)
    visitor(old, 'typed-the-passphrase', null)
    // The same session key in another tree is another session.
    visitor(other, 'said-nothing', link)
    const fromALink = note(old, 'came-with-a-link')
    const second = note(old, 'came-with-a-link')
    const fromTheKeeper = note(old, 'typed-the-passphrase')
    const fromNobody = note(old, 'said-nothing')
    const before = {
      columns: columns(),
      notes: connection.prepare('select * from tree_feedback order by id').all(),
    }
    migrate('migration:run')

    assert.includeDeepMembers(columns(), before.columns)
    const after = connection.prepare('select * from tree_feedback order by id').all() as any[]
    assert.deepEqual(
      after.map(({ invitation_id: invitation, ...rest }) => rest),
      before.notes
    )
    assert.deepEqual(
      after.map(({ id, invitation_id: invitation }) => [BigInt(id), invitation]),
      [
        [BigInt(fromALink), Number(link)],
        [BigInt(second), Number(link)],
        [BigInt(fromTheKeeper), null],
        [BigInt(fromNobody), null],
      ]
    )

    // The version before knows nothing of the column and still writes.
    const late = note(old, 'came-with-a-link')
    const kept = connection
      .prepare('select invitation_id from tree_feedback where id = ?')
      .pluck()
      .get(late)
    assert.isNull(kept)
  })
})
