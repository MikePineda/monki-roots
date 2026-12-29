import { test } from '@japa/runner'
import type { ApiResponse } from '@japa/api-client'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { syntheticTree } from '@monkiroots/shared/testing'
import { TreeFactory } from '#database/factories/tree_factory'
import { SessionAllowance } from '#domain/session_allowance'
import { FeedbackBox } from '#services/feedback_box'
import { VisitorBook } from '#services/visitor_book'
import { inviteTo, linkCookieFor, passphraseCookieFor } from '#tests/support/invitations'
import { recordRequestLog } from '#tests/support/request_log'
import { TreeFiles } from '#tests/support/tree_files'

/** Words that only the visitor of these tests types. */
const TYPED = ['Brisella', 'Fizzlemoor', 'Quarzel', 'Brumel', 'godmother']
const NAME = 'Brisella Fizzlemoor'
const NOTE = 'The godmother of Brumel'
const TEXT = 'Quimbo was not born in Quarzel.\nHe was born in Brumel.'

test.group('What a visitor typed stays out of the log', (group) => {
  let files: TreeFiles
  let log: ReturnType<typeof recordRequestLog>

  group.each.setup(async () => {
    const allowance = new SessionAllowance(() => 0)
    app.container.swap(SessionAllowance, () => allowance)
    files = await TreeFiles.create()
    log = recordRequestLog()
    return async () => {
      log.stop()
      app.container.restoreAll([SessionAllowance, VisitorBook, FeedbackBox])
      await files.remove()
    }
  })

  test('test_no_log_line_and_no_error_repeats_what_a_visitor_typed', async ({ client, assert }) => {
    const data = syntheticTree()
    const tree = await TreeFactory.merge({ rootPersonId: data.rootPersonId }).create()
    await files.import(tree, data)
    const { invitation } = await inviteTo(tree)
    const [guest, keeper] = [linkCookieFor(tree, invitation.id), passphraseCookieFor(tree)]
    const at = (action: string) => `/api/v1/trees/${tree.slug}/${action}`
    const answer = { name: NAME, identity: { kind: 'other', note: NOTE } }
    const raw = (method: 'PUT' | 'POST', action: string, text: string) =>
      client
        .request(at(action), method)
        .header('cookie', guest)
        .header('content-type', 'application/json')
        .setup((request) => {
          request.request.send(text)
        })
    const say = (body: object) => client.put(at('visitor')).header('cookie', guest).json(body)
    const send = (body: object) => client.post(at('feedback')).header('cookie', guest).json(body)
    const asKeeper = (action: string) => client.get(at(action)).header('cookie', keeper)

    const said = await say(answer)
    const sent = await send({ text: TEXT, page: 'person' })
    const answers: [number, ApiResponse][] = [
      [200, said],
      [201, sent],
      // What cannot be kept, what cannot be read, and what is one too many.
      [422, await say({ name: NAME.repeat(20), identity: { kind: 'other' } })],
      [422, await say({ ...answer, email: `${NAME}@example.com` })],
      [422, await say({ name: NAME, identity: { kind: 'person', personId: NAME } })],
      [400, await raw('PUT', 'visitor', `{"name":"${NAME}`)],
      [422, await raw('PUT', 'visitor', `"${NAME}"`)],
      [422, await send({ text: TEXT.repeat(40) })],
      [422, await send({ text: TEXT, page: NAME })],
      [422, await send({ text: TEXT, personId: NAME })],
      [400, await raw('POST', 'feedback', `{"text":"${TEXT}`)],
      // Whoever came in by a link reads nothing of it, and whoever keeps the tree does.
      [403, await client.get(at('visitors')).header('cookie', guest)],
      [403, await client.get(at('feedback')).header('cookie', guest)],
      [200, await client.get(at('visitor')).header('cookie', guest)],
      [200, await asKeeper('visitors')],
      [200, await asKeeper('feedback')],
      [
        200,
        await client
          .patch(at(`feedback/${sent.body().id}`))
          .header('cookie', keeper)
          .json({ state: 'seen' }),
      ],
    ]
    for (let change = 0; change < 29; change++) await say(answer)
    answers.push([429, await say(answer)])
    for (let note = 0; note < 9; note++) await send({ text: TEXT })
    answers.push([429, await send({ text: TEXT })])
    answers.push([
      204,
      await client
        .delete(at(`feedback/${sent.body().id}`))
        .header('cookie', keeper)
        .json({}),
    ])
    answers.push([
      204,
      await client
        .delete(at(`visitors/${said.body().id}`))
        .header('cookie', keeper)
        .json({}),
    ])

    assert.deepEqual(
      answers.map(([, response]) => response.status()),
      answers.map(([status]) => status)
    )
    // Only whoever typed it and whoever keeps the tree are told any of it again.
    const tellers = new Set([200, 201])
    for (const [status, response] of answers) {
      if (tellers.has(status)) continue
      for (const word of TYPED) assert.notInclude(response.text(), word, `answer ${status}`)
    }
    const logged = log.lines.join('')
    assert.include(logged, 'feedback sent')
    assert.include(logged, 'feedback erased')
    assert.include(logged, 'visitor erased')
    // A refusal is reported by its fixed text.
    assert.include(logged, 'Only whoever keeps the tree may do this')
    assert.include(logged, 'Too many notes were sent from here, try again later')
    for (const word of TYPED) assert.notInclude(logged, word)
    // And what is kept of it is in two tables only.
    assert.lengthOf(await db.from('tree_visitors'), 0)
  })

  test('test_a_failure_while_keeping_it_is_reported_without_what_was_typed', async ({
    client,
    assert,
  }) => {
    const tree = await TreeFactory.create()
    const cookie = passphraseCookieFor(tree)
    const at = (action: string) => `/api/v1/trees/${tree.slug}/${action}`
    // The database refuses both writes: the tables are gone.
    await db.rawQuery('alter table tree_visitors rename to tree_visitors_away')
    await db.rawQuery('alter table tree_feedback rename to tree_feedback_away')

    const said = await client
      .put(at('visitor'))
      .header('cookie', cookie)
      .json({ name: NAME, identity: { kind: 'other', note: NOTE } })
    const sent = await client.post(at('feedback')).header('cookie', cookie).json({ text: TEXT })

    await db.rawQuery('alter table tree_visitors_away rename to tree_visitors')
    await db.rawQuery('alter table tree_feedback_away rename to tree_feedback')
    said.assertStatus(500)
    sent.assertStatus(500)
    const logged = log.lines.join('')
    assert.include(logged, 'no such table')
    for (const word of TYPED) {
      assert.notInclude(logged, word)
      assert.notInclude(said.text() + sent.text(), word)
    }
  })
})
