import { test } from '@japa/runner'
import type { ApiClient } from '@japa/api-client'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { FEEDBACK_PAGES } from '@monkiroots/shared'
import type { FeedbackEntry, FeedbackPageOfEntries } from '@monkiroots/shared'
import { syntheticTree } from '@monkiroots/shared/testing'
import { TreeFactory } from '#database/factories/tree_factory'
import { TreeFeedbackFactory } from '#database/factories/tree_feedback_factory'
import { MAX_WAITING_FEEDBACK_PER_TREE } from '#domain/feedback_limits'
import { HOURLY_ALLOWANCES, SessionAllowance } from '#domain/session_allowance'
import type Tree from '#models/tree'
import TreeFeedback from '#models/tree_feedback'
import { Clock } from '#services/clock'
import { inviteTo, linkCookieFor, passphraseCookieFor } from '#tests/support/invitations'
import { TreeFiles } from '#tests/support/tree_files'

const HOUR = 3600 * 1000
const NO_INDEX = 'noindex, nofollow'
const DATA = syntheticTree()
const [ROOT, SECOND] = DATA.persons.map(({ id }) => id)
const REFUSED = { code: 'E_INVALID_FEEDBACK', message: 'This note cannot be kept' }
const NOT_FOUND = { code: 'E_FEEDBACK_NOT_FOUND', message: 'There is no such note' }

const url = (slug: string, action: string) => `/api/v1/trees/${slug}/${action}`
const iso = (epochMs: number) => new Date(epochMs).toISOString()

test.group('Tree feedback', (group) => {
  const time = { now: 0, limiter: 0 }
  let files: TreeFiles

  group.each.setup(async () => {
    time.now = Date.now()
    time.limiter = 0
    app.container.swap(Clock, () => ({ now: () => new Date(time.now) }))
    const allowance = new SessionAllowance(() => time.limiter)
    app.container.swap(SessionAllowance, () => allowance)
    files = await TreeFiles.create()
    return async () => {
      app.container.restoreAll([Clock, SessionAllowance])
      await files.remove()
    }
  })

  async function servedTree(data = DATA): Promise<Tree> {
    const tree = await TreeFactory.merge({ rootPersonId: data.rootPersonId }).create()
    await files.import(tree, data)
    return tree
  }

  /** A tree and the cookie of a browser that came into it with a link. */
  async function visited() {
    const tree = await servedTree()
    const { invitation } = await inviteTo(tree)
    return { tree, invitation, cookie: linkCookieFor(tree, invitation.id) }
  }

  const send = (client: ApiClient, tree: Tree, cookie: string, note: unknown) =>
    client
      .post(url(tree.slug, 'feedback'))
      .header('cookie', cookie)
      .json(note as object)
  const notes = (client: ApiClient, tree: Tree, cookie: string, page = '') =>
    client.get(url(tree.slug, `feedback${page}`)).header('cookie', cookie)
  async function pageOf(client: ApiClient, tree: Tree, cookie: string, page = '') {
    const response = await notes(client, tree, cookie, page)
    return response.body() as FeedbackPageOfEntries
  }
  async function stateOf(id: number): Promise<string> {
    const note = await TreeFeedback.findOrFail(id)
    return note.state
  }
  const mark = (
    client: ApiClient,
    tree: Tree,
    id: number | string,
    cookie: string,
    body: unknown
  ) =>
    client
      .patch(url(tree.slug, `feedback/${id}`))
      .header('cookie', cookie)
      .json(body as object)
  const erase = (client: ApiClient, tree: Tree, id: number | string, cookie: string) =>
    client
      .delete(url(tree.slug, `feedback/${id}`))
      .header('cookie', cookie)
      .json({})

  test('test_a_note_remembers_the_link_its_sender_came_in_with', async ({ client, assert }) => {
    const { tree, invitation, cookie } = await visited()

    const fromALink = await send(client, tree, cookie, { text: 'wrong date' })
    const withThePassphrase = await send(client, tree, passphraseCookieFor(tree), { text: 'x' })

    fromALink.assertStatus(201)
    // For the owner to erase what a line of links left. No answer tells it.
    const kept = await TreeFeedback.query().where('tree_id', tree.id).orderBy('id')
    assert.deepEqual(
      kept.map(({ invitationId }) => invitationId),
      [invitation.id, null]
    )
    assert.notInclude(fromALink.text() + withThePassphrase.text(), 'nvitation')
    const read = await notes(client, tree, passphraseCookieFor(tree))
    for (const entry of read.body().feedback) assert.notProperty(entry, 'invitationId')
  })

  test('test_a_note_keeps_nothing_that_nobody_sees', async ({ client, assert }) => {
    const { tree, cookie } = await visited()

    const unseen = await send(client, tree, cookie, { text: '\u200B\u3164\u2028\u{E0041}' })
    const seen = await send(client, tree, cookie, { text: 'wr\u200Bong\u2028da\u202Ete' })

    unseen.assertStatus(422)
    unseen.assertBody(REFUSED)
    seen.assertStatus(201)
    const kept = await TreeFeedback.query().where('tree_id', tree.id)
    assert.deepEqual(
      kept.map(({ text }) => text),
      ['wrong\ndate']
    )
  })

  test('test_anybody_inside_tells_whoever_keeps_the_tree_that_something_is_not_right', async ({
    client,
    assert,
  }) => {
    const { tree, cookie } = await visited()

    const response = await send(client, tree, cookie, {
      personId: SECOND,
      page: 'person',
      text: '  Quimbo was not born in Quarzel.\r\n\r\n\r\n\r\nHe was born in  Brumel. ',
    })

    response.assertStatus(201)
    response.assertHeader('cache-control', 'no-store')
    response.assertHeader('x-robots-tag', NO_INDEX)
    const [row] = await db.from('tree_feedback')
    // The receipt repeats nothing of what was sent.
    response.assertBody({ id: row.id, createdAt: iso(time.now) })
    assert.deepInclude(row, {
      tree_id: tree.id,
      person_id: SECOND,
      page: 'person',
      text: 'Quimbo was not born in Quarzel.\n\nHe was born in Brumel.',
      state: 'new',
      created_at: time.now,
    })
    assert.match(row.session_key, /^[0-9a-f]{64}$/)
    // Whoever typed the passphrase sends one the same way, about nobody and from no page.
    const plain = await send(client, tree, passphraseCookieFor(tree), { text: 'x' })
    plain.assertStatus(201)
    const [, second] = await db.from('tree_feedback').orderBy('id')
    assert.deepInclude(second, { person_id: null, page: null, text: 'x' })
  })

  test('test_a_note_comes_from_every_kind_of_page_and_no_other: {$self}')
    .with([...FEEDBACK_PAGES])
    .run(async ({ client }, page) => {
      const { tree, cookie } = await visited()

      const response = await send(client, tree, cookie, { page, text: 'Not right.' })

      response.assertStatus(201)
    })

  test('test_a_note_that_cannot_be_kept_is_refused_and_repeats_nothing: {$i}')
    .with([
      ['Zelpha is not right'],
      {},
      { text: '' },
      { text: ' \n\t ' },
      { text: '<>' },
      { text: ['Zelpha is not right'] },
      { text: `Zelpha ${'x'.repeat(994)}` },
      { text: 'Zelpha is not right', page: 'settings' },
      { text: 'Zelpha is not right', page: '/t/glim/persona/S000001' },
      { text: 'Zelpha is not right', personId: 7 },
      // Whoever it is about has to be in the tree that is served.
      { text: 'Zelpha is not right', personId: 'Zelpha-1' },
      { text: 'Zelpha is not right', state: 'done' },
      { text: 'Zelpha is not right', name: 'Zelpha Glimworth' },
    ])
    .run(async ({ client, assert }, note) => {
      const { tree, cookie } = await visited()

      const response = await send(client, tree, cookie, note)

      response.assertStatus(422)
      response.assertBody(REFUSED)
      response.assertHeader('cache-control', 'no-store')
      assert.lengthOf(await db.from('tree_feedback'), 0)
    })

  test('test_a_note_of_a_thousand_characters_is_kept_as_plain_text', async ({ client, assert }) => {
    const { tree, cookie } = await visited()
    const long = await send(client, tree, cookie, { text: 'ñ'.repeat(1000) })
    long.assertStatus(201)

    const response = await send(client, tree, cookie, {
      text: '<img src=x onerror=alert(1)>\u001b[2J Zelpha\u202E is <b>not</b> right',
    })

    response.assertStatus(201)
    const [, row] = await db.from('tree_feedback').orderBy('id')
    assert.equal(row.text, 'img src=x onerror=alert(1)[2J Zelpha is bnot/b right')
    assert.notMatch(row.text, /[<>\p{Cc}\u202A-\u202E]/u)
  })

  test('test_a_session_sends_ten_notes_in_an_hour_and_no_more', async ({ client, assert }) => {
    const { tree, invitation, cookie } = await visited()
    assert.equal(HOURLY_ALLOWANCES.feedback, 10)
    for (let sent = 0; sent < 10; sent++) {
      const response = await send(client, tree, cookie, { text: `Not right ${sent}` })
      response.assertStatus(201)
      time.limiter += 60_000
    }
    // What is refused for what it says takes nothing from the count.
    const invalid = await send(client, tree, cookie, { text: '' })
    invalid.assertStatus(422)

    const oneMore = await send(client, tree, cookie, { text: 'Zelpha is not right' })
    const another = await send(client, tree, linkCookieFor(tree, invitation.id), { text: 'x' })

    oneMore.assertStatus(429)
    oneMore.assertBody({
      code: 'E_TOO_MANY_FEEDBACK',
      message: 'Too many notes were sent from here, try again later',
    })
    oneMore.assertHeader('retry-after', String(50 * 60))
    oneMore.assertHeader('cache-control', 'no-store')
    another.assertStatus(201)
    assert.lengthOf(await db.from('tree_feedback'), 11)
    time.limiter += 50 * 60_000
    const later = await send(client, tree, cookie, { text: 'Zelpha is not right' })
    later.assertStatus(201)
  })

  test('test_a_tree_holds_five_hundred_notes_that_wait_and_no_more', async ({ client, assert }) => {
    const [{ tree, cookie }, other] = [await visited(), await TreeFactory.create()]
    assert.equal(MAX_WAITING_FEEDBACK_PER_TREE, 500)
    const row = (treeId: number, state: string, index: number) => ({
      tree_id: treeId,
      session_key: 'a'.repeat(64),
      text: `Not right ${index}`,
      state,
      created_at: time.now,
    })
    const rows = [
      // New or seen, a note waits. One that is done does not, nor one of another tree.
      ...Array.from({ length: 499 }, (_, index) => row(tree.id, index % 2 ? 'new' : 'seen', index)),
      ...Array.from({ length: 30 }, (_, index) => row(tree.id, 'done', index)),
      ...Array.from({ length: 30 }, (_, index) => row(other.id, 'new', index)),
    ]
    // SQLite takes a few hundred rows in one statement, and no more.
    for (let from = 0; from < rows.length; from += 100) {
      await db.table('tree_feedback').multiInsert(rows.slice(from, from + 100))
    }

    const last = await send(client, tree, cookie, { text: 'Not right.' })
    const oneMore = await send(client, tree, cookie, { text: 'Zelpha is not right' })

    last.assertStatus(201)
    oneMore.assertStatus(409)
    oneMore.assertBody({
      code: 'E_TREE_FEEDBACK_FULL',
      message: 'Too many notes of this tree are waiting to be read',
    })
    oneMore.assertHeader('cache-control', 'no-store')
    // Dealing with one, or erasing it, makes room.
    const keeper = passphraseCookieFor(tree)
    await mark(client, tree, last.body().id, keeper, { state: 'done' })
    const afterOneIsDone = await send(client, tree, cookie, { text: 'Not right.' })
    afterOneIsDone.assertStatus(201)
    const full = await send(client, tree, cookie, { text: 'Not right.' })
    full.assertStatus(409)
    await erase(client, tree, afterOneIsDone.body().id, keeper)
    const afterOneIsErased = await send(client, tree, cookie, { text: 'Not right.' })
    afterOneIsErased.assertStatus(201)
  })

  test('test_whoever_keeps_the_tree_reads_its_notes_newest_first_with_who_sent_them', async ({
    client,
    assert,
  }) => {
    const { tree, invitation, cookie } = await visited()
    const other = await servedTree(syntheticTree({ seed: 2 }))
    const said = await client
      .put(url(tree.slug, 'visitor'))
      .header('cookie', cookie)
      .json({ name: 'Brisella Fizzlemoor', identity: { kind: 'person', personId: SECOND } })
    const first = await send(client, tree, cookie, { personId: ROOT, page: 'fan', text: 'One.' })
    time.now += HOUR
    // Somebody who said nothing about themselves, and says it only later.
    const quiet = linkCookieFor(tree, invitation.id)
    const second = await send(client, tree, quiet, { text: 'Two.' })
    await TreeFeedbackFactory.merge({ treeId: other.id, text: 'Zelpha is not right' }).create()
    const keeper = passphraseCookieFor(tree)

    const response = await notes(client, tree, keeper)

    response.assertStatus(200)
    response.assertHeader('cache-control', 'no-store')
    response.assertHeader('x-robots-tag', NO_INDEX)
    assert.deepEqual(response.body(), {
      feedback: [
        {
          id: second.body().id,
          personId: null,
          page: null,
          text: 'Two.',
          state: 'new',
          createdAt: iso(time.now),
          visitor: null,
        },
        {
          id: first.body().id,
          personId: ROOT,
          page: 'fan',
          text: 'One.',
          state: 'new',
          createdAt: iso(time.now - HOUR),
          visitor: said.body(),
        },
      ],
      page: 1,
      perPage: 50,
      total: 2,
    })
    const rows = await db.from('tree_feedback')
    for (const { session_key: key } of rows) assert.notInclude(response.text(), key)
    await client
      .put(url(tree.slug, 'visitor'))
      .header('cookie', quiet)
      .json({ name: 'Zelpha Glimworth', identity: { kind: 'other' } })
    const later = await notes(client, tree, keeper)
    assert.equal(later.body().feedback[0].visitor.name, 'Zelpha Glimworth')
  })

  test('test_the_notes_of_a_tree_come_in_pages_of_fifty', async ({ client, assert }) => {
    const tree = await servedTree()
    const rows = await TreeFeedbackFactory.merge({ treeId: tree.id }).createMany(51)
    const keeper = passphraseCookieFor(tree)

    const first = await pageOf(client, tree, keeper)
    const second = await pageOf(client, tree, keeper, '?page=2')

    assert.deepInclude(first, { page: 1, perPage: 50, total: 51 })
    assert.deepInclude(second, { page: 2, perPage: 50, total: 51 })
    const newestFirst = [...rows].sort((a, b) => b.createdAt - a.createdAt).map(({ id }) => id)
    assert.deepEqual(
      [...first.feedback, ...second.feedback].map(({ id }) => id),
      newestFirst
    )
    assert.lengthOf(second.feedback, 1)
    assert.propertyVal(await pageOf(client, tree, keeper, '?page=x'), 'page', 1)
  })

  test('test_whoever_keeps_the_tree_says_how_far_a_note_got', async ({ client, assert }) => {
    const [tree, other] = [await servedTree(), await TreeFactory.create()]
    const note = await TreeFeedbackFactory.merge({ treeId: tree.id }).create()
    const elsewhere = await TreeFeedbackFactory.merge({ treeId: other.id }).create()
    const keeper = passphraseCookieFor(tree)

    for (const state of ['seen', 'done', 'new', 'done'] as const) {
      const response = await mark(client, tree, note.id, keeper, { state })

      response.assertStatus(200)
      response.assertHeader('cache-control', 'no-store')
      const entry = response.body() as FeedbackEntry
      assert.deepEqual(entry, {
        id: note.id,
        personId: null,
        page: null,
        text: note.text,
        state,
        createdAt: iso(note.createdAt),
        visitor: null,
      })
      assert.equal(await stateOf(note.id), state)
    }
    for (const body of [{ state: 'erased' }, { state: null }, {}, { text: 'Zelpha' }, ['seen']]) {
      const response = await mark(client, tree, note.id, keeper, body)
      response.assertStatus(422)
      response.assertBody(REFUSED)
    }
    for (const id of [elsewhere.id, 'abc', '0', '999999999']) {
      const response = await mark(client, tree, id, keeper, { state: 'seen' })
      response.assertStatus(404)
      response.assertBody(NOT_FOUND)
    }
    assert.equal(await stateOf(note.id), 'done')
    assert.equal(await stateOf(elsewhere.id), 'new')
  })

  test('test_whoever_keeps_the_tree_erases_a_note_for_good', async ({ client, assert }) => {
    const [tree, other] = [await servedTree(), await TreeFactory.create()]
    const note = await TreeFeedbackFactory.merge({ treeId: tree.id }).create()
    const elsewhere = await TreeFeedbackFactory.merge({ treeId: other.id }).create()
    const keeper = passphraseCookieFor(tree)

    const erased = await erase(client, tree, note.id, keeper)

    erased.assertStatus(204)
    erased.assertHeader('cache-control', 'no-store')
    assert.isNull(await TreeFeedback.find(note.id))
    for (const id of [note.id, elsewhere.id, 'abc', '1e3']) {
      const response = await erase(client, tree, id, keeper)
      response.assertStatus(404)
      response.assertBody(NOT_FOUND)
    }
    assert.isNotNull(await TreeFeedback.find(elsewhere.id))
  })
})
