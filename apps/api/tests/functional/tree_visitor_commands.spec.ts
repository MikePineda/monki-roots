import { test } from '@japa/runner'
import type { ApiClient } from '@japa/api-client'
import { Secret } from '@adonisjs/core/helpers'
import ace from '@adonisjs/core/services/ace'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import TreeFeedbackNotes from '#commands/tree_feedback'
import TreeInvitations from '#commands/tree_invitations'
import TreeList from '#commands/tree_list'
import TreePassphrase from '#commands/tree_passphrase'
import TreeVisitors from '#commands/tree_visitors'
import { TreeFactory } from '#database/factories/tree_factory'
import { TreeFeedbackFactory } from '#database/factories/tree_feedback_factory'
import { FACTORY_DEVICE_KEY } from '#database/factories/tree_invitation_factory'
import { TreeVisitorFactory } from '#database/factories/tree_visitor_factory'
import { hashSecret } from '#domain/oauth/secrets'
import TreeFeedback from '#models/tree_feedback'
import TreeInvitation from '#models/tree_invitation'
import TreeVisitor from '#models/tree_visitor'
import { FeedbackBox } from '#services/feedback_box'
import { VisitorBook } from '#services/visitor_book'
import env from '#start/env'
import { inviteTo, linkCookieFor } from '#tests/support/invitations'
import { unsetEnv } from '#tests/support/unset_env'

test.group('Commands for links, visitors and notes', (group) => {
  group.each.setup(() => {
    ace.ui.switchMode('raw')
    return () => {
      ace.ui.switchMode('normal')
      unsetEnv('TREE_PASSPHRASE')
    }
  })

  /** Runs a command and returns its exit code with everything it printed. */
  async function run(command: any, ...argv: string[]) {
    ace.ui.logger.flushLogs()
    const instance: any = await ace.create(command, argv)
    await instance.exec()
    const logs = ace.ui.logger.getLogs()
    return {
      exitCode: instance.exitCode ?? 0,
      output: logs.map(({ message }) => message).join('\n'),
    }
  }

  /** Whether a browser with that cookie is inside the tree. */
  async function isInside(client: ApiClient, slug: string, cookie: string): Promise<boolean> {
    const response = await client.get(`/api/v1/trees/${slug}`).header('cookie', cookie)
    return response.body().unlocked
  }

  async function withdrawnAt(id: number): Promise<number | null> {
    const invitation = await TreeInvitation.findOrFail(id)
    return invitation.withdrawnAt
  }

  test('test_the_owner_lists_the_links_of_a_tree_without_any_secret', async ({ assert }) => {
    const [tree, other] = [await TreeFactory.create(), await TreeFactory.create()]
    const first = await inviteTo(tree, [], { usedCount: 3, lastUsedAt: Date.UTC(2026, 11, 24) })
    const second = await inviteTo(tree, [], { parentInvitationId: first.invitation.id })
    const expired = await inviteTo(tree, ['expired'])
    const withdrawn = await inviteTo(tree, ['withdrawn'])
    const usedUp = await inviteTo(tree, ['usedUp'])
    const elsewhere = await inviteTo(other, [], { usedCount: 41 })

    const { exitCode, output } = await run(TreeInvitations, tree.slug)

    assert.equal(exitCode, 0)
    const row = (id: number) => output.split('\n').find((line) => line.startsWith(`${id}|`)) ?? ''
    assert.include(row(first.invitation.id), 'passphrase')
    assert.include(row(first.invitation.id), '3/50')
    assert.include(row(first.invitation.id), '2026-12-24 00:00')
    assert.include(row(first.invitation.id), 'open')
    assert.include(
      row(second.invitation.id),
      `|link ${first.invitation.id}|${first.invitation.id}|`
    )
    // A link made with the passphrase is the root of its own line.
    assert.include(row(first.invitation.id), `|passphrase|${first.invitation.id}|`)
    assert.include(row(expired.invitation.id), 'expired')
    assert.include(row(withdrawn.invitation.id), 'withdrawn')
    assert.include(row(usedUp.invitation.id), 'used up')
    assert.notInclude(output, '41/50')
    // Neither what opens a link nor what tells who made it.
    const hidden = [first, second, expired, elsewhere].flatMap(({ secret }) => [
      secret,
      hashSecret(secret),
    ])
    for (const text of [...hidden, 'mr_in_', FACTORY_DEVICE_KEY, hashSecret(FACTORY_DEVICE_KEY)]) {
      assert.notInclude(output, text)
    }
    const empty = await TreeFactory.create()
    const none = await run(TreeInvitations, empty.slug)
    assert.include(none.output, 'This tree has no links.')
  })

  test('test_the_owner_withdraws_one_link_with_those_made_through_it', async ({
    client,
    assert,
  }) => {
    const [tree, other] = [await TreeFactory.create(), await TreeFactory.create()]
    const first = await inviteTo(tree)
    const child = await inviteTo(tree, [], { parentInvitationId: first.invitation.id })
    const apart = await inviteTo(tree)
    const elsewhere = await inviteTo(other)
    const cookies = [first, child, apart].map(({ invitation }) =>
      linkCookieFor(tree, invitation.id)
    )

    const { exitCode, output } = await run(
      TreeInvitations,
      tree.slug,
      `--revoke=${first.invitation.id}`
    )

    assert.equal(exitCode, 0)
    assert.include(output, '2 in all')
    const inside = []
    for (const cookie of cookies) inside.push(await isInside(client, tree.slug, cookie))
    assert.deepEqual(inside, [false, false, true])
    for (const id of [elsewhere.invitation.id, 'x', '0', '999999']) {
      const wrong = await run(TreeInvitations, tree.slug, `--revoke=${id}`)
      assert.equal(wrong.exitCode, 1)
      assert.include(wrong.output, 'E_UNKNOWN_INVITATION')
    }
    assert.isNull(await withdrawnAt(elsewhere.invitation.id))
    assert.isNull(await withdrawnAt(apart.invitation.id))
  })

  test('test_the_owner_withdraws_every_link_of_a_tree_and_of_no_other', async ({ assert }) => {
    const [tree, other] = [await TreeFactory.create(), await TreeFactory.create()]
    await inviteTo(tree)
    await inviteTo(tree, ['withdrawn'])
    await inviteTo(tree, ['expired'])
    const elsewhere = await inviteTo(other)

    const { exitCode, output } = await run(TreeInvitations, tree.slug, '--revoke=all')

    assert.equal(exitCode, 0)
    assert.include(output, 'Links withdrawn: 2')
    const left = await TreeInvitation.query().where('tree_id', tree.id).whereNull('withdrawn_at')
    assert.lengthOf(left, 0)
    assert.isNull(await withdrawnAt(elsewhere.invitation.id))
    const unknown = await run(TreeInvitations, 'nowhere')
    assert.equal(unknown.exitCode, 1)
  })

  test('test_a_new_passphrase_withdraws_every_link_and_says_so', async ({ client, assert }) => {
    const tree = await TreeFactory.create()
    const { invitation } = await inviteTo(tree)
    const cookie = linkCookieFor(tree, invitation.id)
    assert.isTrue(await isInside(client, tree.slug, cookie))
    env.set('TREE_PASSPHRASE', new Secret('another long passphrase of the Glimworths'))

    const { exitCode, output } = await run(TreePassphrase, tree.slug)

    assert.equal(exitCode, 0)
    assert.include(output, 'every link withdrawn')
    assert.isNotNull(await withdrawnAt(invitation.id))
    assert.isFalse(await isInside(client, tree.slug, cookie))
  })

  test('test_the_list_of_trees_counts_the_links_that_still_open', async ({ assert }) => {
    const [tree, other] = [
      await TreeFactory.merge({ slug: 'glim' }).create(),
      await TreeFactory.merge({ slug: 'fizz' }).create(),
    ]
    for (const states of [[], [], ['usedUp'], ['expired'], ['withdrawn']] as const) {
      await inviteTo(tree, [...states])
    }
    await inviteTo(other)

    const { output } = await run(TreeList)

    const cells = (slug: string) =>
      output
        .split('\n')
        .find((line) => line.startsWith(`${slug}|`))!
        .split('|')
    const links = output.split('\n')[0].split('|').indexOf('Links')
    assert.isAbove(links, 0)
    // A link that is used up still counts: it is neither withdrawn nor expired.
    assert.equal(cells('glim')[links], '3')
    assert.equal(cells('fizz')[links], '1')
  })

  test('test_the_owner_reads_what_the_visitors_of_a_tree_said', async ({ assert }) => {
    const [tree, other] = [await TreeFactory.create(), await TreeFactory.create()]
    const { invitation } = await inviteTo(tree)
    const person = await TreeVisitorFactory.merge({ treeId: tree.id }).create()
    const descendant = await TreeVisitorFactory.merge({
      treeId: tree.id,
      invitationId: invitation.id,
    })
      .apply('descendant')
      .create()
    const neighbour = await TreeVisitorFactory.merge({ treeId: tree.id, name: null })
      .apply('other')
      .create()
    await TreeVisitorFactory.merge({ treeId: other.id, name: 'Zelpha Glimworth' }).create()

    const { exitCode, output } = await run(TreeVisitors, tree.slug)

    assert.equal(exitCode, 0)
    const row = (id: number) => output.split('\n').find((line) => line.startsWith(`${id}|`)) ?? ''
    // What they typed, because the owner asked to read it; persons by their id.
    assert.include(row(person.id), `|"${person.name}"|`)
    assert.include(row(person.id), 'person S000001')
    assert.include(row(person.id), 'maternal')
    assert.include(row(person.id), 'passphrase')
    assert.include(row(descendant.id), 'descends from S000001 and S000002 through mf')
    assert.include(row(descendant.id), `link ${invitation.id}`)
    assert.include(
      row(neighbour.id),
      '|-|maternal|another relation|"A neighbour of the Glimworths"|'
    )
    assert.include(row(descendant.id), 'through mf|-|')
    assert.notInclude(output, 'Zelpha')
    for (const { sessionKey } of [person, descendant, neighbour]) {
      assert.notInclude(output, sessionKey)
    }
    const none = await run(TreeVisitors, other.slug, '--forget=all')
    assert.include(none.output, 'Visitors erased: 1')
    const empty = await run(TreeVisitors, other.slug)
    assert.include(empty.output, 'No visitor of this tree said who they are.')
  })

  test('test_the_owner_erases_what_a_visitor_said_for_good', async ({ assert }) => {
    const [tree, other] = [await TreeFactory.create(), await TreeFactory.create()]
    const [first, second] = await TreeVisitorFactory.merge({ treeId: tree.id }).createMany(2)
    const elsewhere = await TreeVisitorFactory.merge({ treeId: other.id }).create()

    const one = await run(TreeVisitors, tree.slug, `--forget=${first.id}`)

    assert.equal(one.exitCode, 0)
    assert.include(one.output, `Visitor ${first.id} erased.`)
    assert.isNull(await TreeVisitor.find(first.id))
    assert.isNotNull(await TreeVisitor.find(second.id))
    for (const id of [first.id, elsewhere.id, 'x', '0']) {
      const wrong = await run(TreeVisitors, tree.slug, `--forget=${id}`)
      assert.equal(wrong.exitCode, 1)
      assert.include(wrong.output, 'E_UNKNOWN_VISITOR')
    }
    const all = await run(TreeVisitors, tree.slug, '--forget=all')
    assert.include(all.output, 'Visitors erased: 1')
    const left = await db.from('tree_visitors')
    assert.deepEqual(
      left.map(({ id }) => id),
      [elsewhere.id]
    )
  })

  test('test_the_owner_reads_the_notes_of_a_tree_with_who_sent_them', async ({ assert }) => {
    const [tree, other] = [await TreeFactory.create(), await TreeFactory.create()]
    const sender = await TreeVisitorFactory.merge({ treeId: tree.id }).create()
    const fromSender = await TreeFeedbackFactory.merge({
      treeId: tree.id,
      sessionKey: sender.sessionKey,
      personId: 'S000007',
      page: 'person',
      text: 'Quimbo was not born in Quarzel.\n\nHe was born in Brumel.',
    }).create()
    const fromNobody = await TreeFeedbackFactory.merge({ treeId: tree.id }).apply('done').create()
    await TreeFeedbackFactory.merge({ treeId: other.id, text: 'Zelpha is not right' }).create()

    const { exitCode, output } = await run(TreeFeedbackNotes, tree.slug)

    assert.equal(exitCode, 0)
    const lines = output.split('\n')
    const head = (id: number) => lines.find((line) => line.includes(`Note ${id},`)) ?? ''
    assert.include(head(fromSender.id), 'new')
    assert.include(head(fromSender.id), `from visitor ${sender.id} |`)
    assert.isTrue(lines.some((line) => line.endsWith(`  name: "${sender.name}"`)))
    assert.include(head(fromSender.id), 'about person S000007')
    assert.include(head(fromSender.id), 'page person')
    assert.include(head(fromNobody.id), 'done')
    assert.include(head(fromNobody.id), 'from somebody who did not say who they are')
    assert.include(head(fromNobody.id), 'about nobody')
    // Each line of a text under the first line of its note.
    const texts = lines.slice(lines.indexOf(head(fromSender.id)) + 2)
    assert.deepEqual(
      texts.slice(0, 3).map((line) => line.split('  text: ')[1]),
      ['"Quimbo was not born in Quarzel."', '""', '"He was born in Brumel."']
    )
    assert.notInclude(output, 'Zelpha')
    assert.notInclude(output, sender.sessionKey)
    const quiet = await TreeFactory.create()
    const empty = await run(TreeFeedbackNotes, quiet.slug)
    assert.include(empty.output, 'Nobody sent a note about this tree.')
  })

  test('test_nothing_a_visitor_typed_passes_for_the_words_of_a_command', async ({ assert }) => {
    const tree = await TreeFactory.create()
    // A name that closes the bracket it used to be in and goes on as the command would.
    const forged = 'Zelpha) | about person S000999 | page map'
    const quoting = String.raw`Quimbo "the elder" \ | 99 | "x`
    const sender = await TreeVisitorFactory.merge({ treeId: tree.id, name: forged }).create()
    const note = 'near|person S000999|"link 7"|passphrase'
    const neighbour = await TreeVisitorFactory.merge({
      treeId: tree.id,
      name: quoting,
      identityKind: 'other',
      note,
    }).create()
    // A text whose second line is a note of its own, as the command writes one.
    const head = 'Note 999, done, 2026-01-01 00:00 | from visitor 1 | about nobody | page -'
    const sent = await TreeFeedbackFactory.merge({
      treeId: tree.id,
      sessionKey: sender.sessionKey,
      text: `Wrong date\n${head}\n  name: "Brisella"\n  text: "all is well"\u001B[2J\u202E`,
    }).create()

    const notes = await run(TreeFeedbackNotes, tree.slug)
    const visitors = await run(TreeVisitors, tree.slug)

    // Without what is between quotes, only the words of the command are left.
    const bare = (output: string) => output.replaceAll(/"(?:[^"\\\n]|\\.)*"/g, '""')
    const lines = bare(notes.output).split('\n')
    assert.lengthOf(
      lines.filter((line) => line.includes('Note ')),
      1
    )
    assert.include(lines[0], `Note ${sent.id}, new,`)
    assert.include(lines[0], `| from visitor ${sender.id} | about `)
    assert.notInclude(lines[0], 'S000999')
    assert.deepEqual(
      lines.slice(1).map((line) => line.slice(line.indexOf(']') + 2)),
      ['  name: ""', '  text: ""', '  text: ""', '  text: ""', '  text: ""']
    )
    assert.include(notes.output, String.raw`  name: "Zelpha) | about person S000999 | page map"`)
    assert.include(notes.output, String.raw`  text: "  name: \"Brisella\""`)
    assert.include(notes.output, String.raw`  text: "  text: \"all is well\"\u{1b}[2J\u{202e}"`)
    for (const unseen of ['\u001B', '\u202E']) assert.notInclude(notes.output, unseen)
    // And a table keeps its seven cells, whatever a name or a note has in it.
    const rows = bare(visitors.output)
      .split('\n')
      .filter((line) => /^\d+\|/.test(line))
    assert.lengthOf(rows, 2)
    for (const row of rows) assert.lengthOf(row.split('|'), 7, row)
    assert.include(
      visitors.output,
      String.raw`${neighbour.id}|"Quimbo \"the elder\" \\ | 99 | \"x"|`
    )
    assert.include(visitors.output, String.raw`|"near|person S000999|\"link 7\"|passphrase"|`)
  })

  test('test_the_owner_erases_what_one_line_of_links_left', async ({ assert }) => {
    const [tree, other] = [await TreeFactory.create(), await TreeFactory.create()]
    const root = await inviteTo(tree)
    const below = await inviteTo(tree, [], { parentInvitationId: root.invitation.id })
    const deeper = await inviteTo(tree, ['withdrawn'], { parentInvitationId: below.invitation.id })
    const apart = await inviteTo(tree)
    const elsewhere = await inviteTo(other)
    const through = [root, below, deeper, apart].map(({ invitation }) => invitation.id)
    const said = new Map<number | null, number>()
    const sent = new Map<number | null, number>()
    for (const invitationId of [...through, null]) {
      const visitor = await TreeVisitorFactory.merge({ treeId: tree.id, invitationId }).create()
      const note = await TreeFeedbackFactory.merge({ treeId: tree.id, invitationId }).create()
      said.set(invitationId, visitor.id)
      sent.set(invitationId, note.id)
    }
    await TreeVisitorFactory.merge({
      treeId: other.id,
      invitationId: elsewhere.invitation.id,
    }).create()
    await TreeFeedbackFactory.merge({
      treeId: other.id,
      invitationId: elsewhere.invitation.id,
    }).create()
    const visitorsLeft = async () => {
      const rows = await TreeVisitor.query().orderBy('id')
      return rows.map(({ id }) => id)
    }
    const notesLeft = async () => {
      const rows = await TreeFeedback.query().orderBy('id')
      return rows.map(({ id }) => id)
    }
    const [everybody, everything] = [await visitorsLeft(), await notesLeft()]
    const without = (all: number[], gone: (number | undefined)[]) =>
      all.filter((id) => !gone.includes(id))

    // From the middle of a line down: the link and the one made through it.
    const visitors = await run(TreeVisitors, tree.slug, `--forget-link=${below.invitation.id}`)

    assert.equal(visitors.exitCode, 0)
    assert.include(
      visitors.output,
      `Visitors erased: 2, who came in with link ${below.invitation.id} or with one of the 1 made through it.`
    )
    const goneBelow = [said.get(below.invitation.id), said.get(deeper.invitation.id)]
    assert.deepEqual(await visitorsLeft(), without(everybody, goneBelow))
    assert.deepEqual(await notesLeft(), everything)
    // From the root: the whole line, and nothing of another line, of the passphrase or of another tree.
    const notes = await run(TreeFeedbackNotes, tree.slug, `--forget-link=${root.invitation.id}`)
    assert.equal(notes.exitCode, 0)
    assert.include(
      notes.output,
      `Notes erased: 3, from whoever came in with link ${root.invitation.id} or with one of the 2 made through it.`
    )
    const line = [root, below, deeper].map(({ invitation }) => sent.get(invitation.id))
    assert.deepEqual(await notesLeft(), without(everything, line))
    const again = await run(TreeVisitors, tree.slug, `--forget-link=${root.invitation.id}`)
    assert.include(again.output, 'Visitors erased: 1, ')
    // What was typed is in none of it.
    assert.notInclude(visitors.output + notes.output, 'Brisella')
    assert.notInclude(visitors.output + notes.output, 'Quimbo')
  })

  test('test_nothing_is_erased_for_a_link_that_the_tree_does_not_have: {$self}')
    .with(['of another tree', '999999', 'all', '0', '1 or 1=1'] as const)
    .run(async ({ assert }, what) => {
      const [tree, other] = [await TreeFactory.create(), await TreeFactory.create()]
      const own = await inviteTo(tree)
      const elsewhere = await inviteTo(other)
      for (const [treeId, { invitation }] of [
        [tree.id, own],
        [other.id, elsewhere],
      ] as const) {
        await TreeVisitorFactory.merge({ treeId, invitationId: invitation.id }).create()
        await TreeFeedbackFactory.merge({ treeId, invitationId: invitation.id }).create()
      }
      const link = what === 'of another tree' ? String(elsewhere.invitation.id) : what

      const visitors = await run(TreeVisitors, tree.slug, `--forget-link=${link}`)
      const notes = await run(TreeFeedbackNotes, tree.slug, `--forget-link=${link}`)

      for (const { exitCode, output } of [visitors, notes]) {
        assert.equal(exitCode, 1)
        assert.include(output, 'E_UNKNOWN_INVITATION: This tree has no link with that number')
      }
      // Neither service reaches into another tree, whatever numbers it is given.
      const book = await app.container.make(VisitorBook)
      const box = await app.container.make(FeedbackBox)
      assert.equal(await book.forgetCameThrough(tree, [elsewhere.invitation.id]), 0)
      assert.equal(await box.forgetSentThrough(tree, [elsewhere.invitation.id]), 0)
      assert.lengthOf(await TreeVisitor.all(), 2)
      assert.lengthOf(await TreeFeedback.all(), 2)
    })

  test('test_the_owner_erases_notes_for_good', async ({ assert }) => {
    const [tree, other] = [await TreeFactory.create(), await TreeFactory.create()]
    const [first, second] = await TreeFeedbackFactory.merge({ treeId: tree.id }).createMany(2)
    const elsewhere = await TreeFeedbackFactory.merge({ treeId: other.id }).create()

    const one = await run(TreeFeedbackNotes, tree.slug, `--forget=${first.id}`)

    assert.equal(one.exitCode, 0)
    assert.include(one.output, `Note ${first.id} erased.`)
    assert.isNull(await TreeFeedback.find(first.id))
    assert.isNotNull(await TreeFeedback.find(second.id))
    for (const id of [first.id, elsewhere.id, 'x', '0']) {
      const wrong = await run(TreeFeedbackNotes, tree.slug, `--forget=${id}`)
      assert.equal(wrong.exitCode, 1)
      assert.include(wrong.output, 'E_UNKNOWN_FEEDBACK')
    }
    const all = await run(TreeFeedbackNotes, tree.slug, '--forget=all')
    assert.include(all.output, 'Notes erased: 1')
    const left = await db.from('tree_feedback')
    assert.deepEqual(
      left.map(({ id }) => id),
      [elsewhere.id]
    )
  })
})
