import { test } from '@japa/runner'
import type { ApiClient, ApiResponse } from '@japa/api-client'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import type { VisitorPage, VisitorRecord } from '@monkiroots/shared'
import { syntheticTree } from '@monkiroots/shared/testing'
import { FACTORY_PASSPHRASE, TreeFactory } from '#database/factories/tree_factory'
import { TreeFeedbackFactory } from '#database/factories/tree_feedback_factory'
import { TreeVisitorFactory } from '#database/factories/tree_visitor_factory'
import { HOURLY_ALLOWANCES, SessionAllowance } from '#domain/session_allowance'
import { MAX_VISITORS_PER_TREE } from '#domain/visitor_limits'
import type Tree from '#models/tree'
import TreeVisitor from '#models/tree_visitor'
import { Clock } from '#services/clock'
import { InvitationRegistry } from '#services/invitation_registry'
import { TreeRegistry } from '#services/tree_registry'
import { inviteTo, linkCookieFor, passphraseCookieFor } from '#tests/support/invitations'
import { TreeFiles } from '#tests/support/tree_files'

const HOUR = 3600 * 1000
const NO_INDEX = 'noindex, nofollow'
const DATA = syntheticTree()
const [ROOT, SECOND, THIRD] = DATA.persons.map(({ id }) => id)
const REFUSED = { code: 'E_INVALID_VISITOR', message: 'This answer cannot be kept' }

const url = (slug: string, action: string) => `/api/v1/trees/${slug}/${action}`
const cookieOf = (response: ApiResponse) =>
  (response.header('set-cookie') as unknown as string[])[0].split(';')[0]
const iso = (epochMs: number) => new Date(epochMs).toISOString()

test.group('Tree visitors', (group) => {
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

  const say = (client: ApiClient, tree: Tree, cookie: string, answer: unknown) =>
    client
      .put(url(tree.slug, 'visitor'))
      .header('cookie', cookie)
      .json(answer as object)
  const own = (client: ApiClient, tree: Tree, cookie: string) =>
    client.get(url(tree.slug, 'visitor')).header('cookie', cookie)
  async function nameOf(client: ApiClient, tree: Tree, cookie: string): Promise<string | null> {
    const response = await own(client, tree, cookie)
    return response.body().visitor.name
  }
  const visitors = (client: ApiClient, tree: Tree, cookie: string, page = '') =>
    client.get(url(tree.slug, `visitors${page}`)).header('cookie', cookie)
  const erase = (client: ApiClient, tree: Tree, id: number | string, cookie: string) =>
    client
      .delete(url(tree.slug, `visitors/${id}`))
      .header('cookie', cookie)
      .json({})

  test('test_a_visitor_says_who_they_are_and_reads_it_back', async ({ client, assert }) => {
    const tree = await servedTree()
    const { invitation, secret } = await inviteTo(tree)
    const entered = await client.post(url(tree.slug, 'invitations/redeem')).json({ secret })
    const cookie = cookieOf(entered)
    const nothingYet = await own(client, tree, cookie)
    nothingYet.assertStatus(200)
    nothingYet.assertBody({ visitor: null })

    const response = await say(client, tree, cookie, {
      name: '  Brisella   Fizzlemoor ',
      side: 'maternal',
      identity: { kind: 'person', personId: SECOND },
    })

    response.assertStatus(200)
    response.assertHeader('cache-control', 'no-store')
    response.assertHeader('x-robots-tag', NO_INDEX)
    const [row] = await db.from('tree_visitors')
    response.assertBody({
      id: row.id,
      invitationId: invitation.id,
      name: 'Brisella Fizzlemoor',
      side: 'maternal',
      identity: { kind: 'person', personId: SECOND },
      createdAt: iso(time.now),
      updatedAt: iso(time.now),
    })
    const again = await own(client, tree, cookie)
    again.assertHeader('cache-control', 'no-store')
    again.assertBody({ visitor: response.body() })
    // The session is kept as a hash, which no answer tells.
    assert.match(row.session_key, /^[0-9a-f]{64}$/)
    assert.equal(row.tree_id, tree.id)
    assert.notInclude(response.text() + again.text(), row.session_key)
  })

  test('test_an_answer_given_again_changes_the_same_record', async ({ client, assert }) => {
    const { tree, cookie } = await visited()
    const first = await say(client, tree, cookie, {
      name: 'Brisella Fizzlemoor',
      side: 'both',
      identity: { kind: 'descendant', ancestor: SECOND, through: 'mf', partner: THIRD },
    })
    time.now += HOUR

    const second = await say(client, tree, cookie, {
      identity: { kind: 'other', note: 'A neighbour of the Glimworths' },
    })

    second.assertStatus(200)
    second.assertBody({
      id: first.body().id,
      invitationId: first.body().invitationId,
      // Nothing of the answer before is left.
      name: null,
      side: null,
      identity: { kind: 'other', personId: null, note: 'A neighbour of the Glimworths' },
      createdAt: iso(time.now - HOUR),
      updatedAt: iso(time.now),
    })
    const rows = await db.from('tree_visitors')
    assert.lengthOf(rows, 1)
    assert.deepInclude(rows[0], { person_id: null, through: null, partner_id: null })
  })

  test('test_every_session_has_a_record_of_its_own', async ({ client, assert }) => {
    const { tree, invitation, cookie: phone } = await visited()
    // Two devices that opened the same link are two visitors.
    const laptop = linkCookieFor(tree, invitation.id)
    const other = await servedTree(syntheticTree({ seed: 2 }))
    const identity = { kind: 'other' }

    const ofPhone = await say(client, tree, phone, { name: 'Brisella Fizzlemoor', identity })
    const ofLaptop = await say(client, tree, laptop, { name: 'Zelpha Glimworth', identity })

    assert.notEqual(ofPhone.body().id, ofLaptop.body().id)
    assert.equal(await nameOf(client, tree, phone), 'Brisella Fizzlemoor')
    assert.equal(await nameOf(client, tree, laptop), 'Zelpha Glimworth')
    // And nothing of it is read from another tree.
    const elsewhere = await own(client, other, passphraseCookieFor(other))
    elsewhere.assertBody({ visitor: null })
    assert.lengthOf(await db.from('tree_visitors'), 2)
  })

  test('test_whoever_typed_the_passphrase_may_say_who_they_are_too', async ({ client }) => {
    const tree = await servedTree()
    const unlocked = await client
      .post(url(tree.slug, 'unlock'))
      .json({ passphrase: FACTORY_PASSPHRASE })

    const response = await say(client, tree, cookieOf(unlocked), {
      name: 'Quimbo Glimworth',
      identity: { kind: 'person', personId: ROOT },
    })

    response.assertStatus(200)
    response.assertBodyContains({ invitationId: null, name: 'Quimbo Glimworth' })
  })

  test('test_a_visitor_is_a_person_a_descendant_of_one_or_another_relation: {$i}')
    .with([
      { said: { kind: 'person', personId: THIRD }, kept: { kind: 'person', personId: THIRD } },
      {
        said: { kind: 'descendant', ancestor: SECOND, through: 'm', partner: THIRD },
        kept: { kind: 'descendant', ancestor: SECOND, through: 'm', partner: THIRD },
      },
      {
        said: { kind: 'descendant', ancestor: THIRD, through: 'fmf' },
        kept: { kind: 'descendant', ancestor: THIRD, through: 'fmf', partner: null },
      },
      {
        said: { kind: 'other', personId: SECOND, note: ' Godmother of  Quimbo ' },
        kept: { kind: 'other', personId: SECOND, note: 'Godmother of Quimbo' },
      },
      { said: { kind: 'other' }, kept: { kind: 'other', personId: null, note: null } },
    ])
    .run(async ({ client }, { said, kept }) => {
      const { tree, cookie } = await visited()

      const response = await say(client, tree, cookie, { side: 'unknown', identity: said })

      response.assertStatus(200)
      response.assertBodyContains({ name: null, side: 'unknown', identity: kept })
      const read = await own(client, tree, cookie)
      read.assertBodyContains({ visitor: { identity: kept } })
    })

  test('test_an_answer_that_cannot_be_kept_is_refused_and_repeats_nothing: {$i}')
    .with([
      ['Zelpha Glimworth'],
      { name: 'Zelpha Glimworth' },
      { name: 'Zelpha Glimworth', identity: 'Zelpha Glimworth' },
      { name: 'Zelpha Glimworth', identity: { kind: 'cousin' } },
      // One of the three, and no more than its kind says.
      { name: 'Zelpha Glimworth', identity: { kind: 'person', personId: ROOT, note: 'Zelpha' } },
      { name: 'Zelpha Glimworth', identity: { kind: 'person' } },
      { name: 'Zelpha Glimworth', identity: { kind: 'person', personId: 7 } },
      { name: 'Zelpha Glimworth', identity: { kind: 'other', ancestor: ROOT } },
      { name: `Zelpha ${'x'.repeat(114)}`, identity: { kind: 'other' } },
      { name: { first: 'Zelpha' }, identity: { kind: 'other' } },
      { name: 'Zelpha Glimworth', side: 'the Zelpha side', identity: { kind: 'other' } },
      { name: 'Zelpha Glimworth', identity: { kind: 'other' }, email: 'zelpha@example.com' },
      { identity: { kind: 'other', note: `Zelpha ${'x'.repeat(274)}` } },
      { identity: { kind: 'descendant', ancestor: SECOND, through: 'mfmf' } },
      { identity: { kind: 'descendant', ancestor: SECOND, through: 'Zelpha' } },
      { identity: { kind: 'descendant', ancestor: SECOND, through: '' } },
      { identity: { kind: 'descendant', ancestor: SECOND, through: 'm', partner: SECOND } },
      { identity: { kind: 'descendant', through: 'm' } },
      // Everybody named has to be in the tree that is served.
      { identity: { kind: 'person', personId: 'Zelpha-1' } },
      { identity: { kind: 'descendant', ancestor: 'Zelpha-1', through: 'm' } },
      { identity: { kind: 'descendant', ancestor: SECOND, through: 'm', partner: 'Zelpha-1' } },
      { identity: { kind: 'other', personId: 'Zelpha-1' } },
    ])
    .run(async ({ client, assert }, answer) => {
      const { tree, cookie } = await visited()

      const response = await say(client, tree, cookie, answer)

      response.assertStatus(422)
      response.assertBody(REFUSED)
      response.assertHeader('cache-control', 'no-store')
      assert.lengthOf(await db.from('tree_visitors'), 0)
    })

  test('test_a_name_of_120_characters_and_a_note_of_280_are_kept', async ({ client }) => {
    const { tree, cookie } = await visited()
    const [name, note] = ['ñ'.repeat(120), 'é'.repeat(280)]

    const response = await say(client, tree, cookie, { name, identity: { kind: 'other', note } })

    response.assertStatus(200)
    response.assertBodyContains({ name, identity: { note } })
  })

  test('test_what_a_visitor_types_is_kept_as_plain_text', async ({ client, assert }) => {
    const { tree, cookie } = await visited()

    const response = await say(client, tree, cookie, {
      name: ' <i>Zelpha</i>\u0007\n  Glimworth\u202E ',
      identity: { kind: 'other', note: '<script>alert(1)</script>\u001b[2J\tof Quarzel' },
    })

    response.assertStatus(200)
    const [row] = await db.from('tree_visitors')
    assert.equal(row.name, 'iZelpha/i Glimworth')
    assert.equal(row.note, 'scriptalert(1)/script[2J of Quarzel')
    assert.notMatch(row.name + row.note, /[<>\p{Cc}\u202A-\u202E]/u)
  })

  test('test_a_person_who_is_no_longer_served_cannot_be_named', async ({ client, assert }) => {
    const { tree, cookie } = await visited()
    const last = DATA.persons.at(-1)!.id
    const identity = { kind: 'person', personId: last }
    const before = await say(client, tree, cookie, { identity })
    before.assertStatus(200)
    // A new import, without them.
    const smaller = syntheticTree({ personCount: 50 })
    assert.isFalse(smaller.persons.some(({ id }) => id === last))
    await files.import(tree, smaller)

    const after = await say(client, tree, cookie, { identity })

    after.assertStatus(422)
    after.assertBody(REFUSED)
  })

  test('test_a_session_changes_its_answer_thirty_times_in_an_hour_and_no_more', async ({
    client,
    assert,
  }) => {
    const { tree, invitation, cookie } = await visited()
    assert.equal(HOURLY_ALLOWANCES.visitor_changes, 30)
    const identity = { kind: 'other' }
    for (let change = 0; change < 30; change++) {
      const response = await say(client, tree, cookie, { name: `Brisella ${change}`, identity })
      response.assertStatus(200)
      time.limiter += 60_000
    }
    // What is refused for what it says takes nothing from the count, before or after.
    const invalid = await say(client, tree, cookie, { identity: { kind: 'cousin' } })
    invalid.assertStatus(422)

    const oneMore = await say(client, tree, cookie, { name: 'Zelpha Glimworth', identity })
    const another = await say(client, tree, linkCookieFor(tree, invitation.id), { identity })

    oneMore.assertStatus(429)
    oneMore.assertBody({
      code: 'E_TOO_MANY_VISITOR_CHANGES',
      message: 'The answer was changed too often, try again later',
    })
    oneMore.assertHeader('retry-after', String(30 * 60))
    oneMore.assertHeader('cache-control', 'no-store')
    another.assertStatus(200)
    assert.equal(await nameOf(client, tree, cookie), 'Brisella 29')
    time.limiter += 30 * 60_000
    const later = await say(client, tree, cookie, { name: 'Zelpha Glimworth', identity })
    later.assertStatus(200)
  })

  test('test_a_full_book_never_refuses_whoever_keeps_the_tree', async ({ client, assert }) => {
    const { tree, invitation } = await visited()
    await db.rawQuery(
      `with recursive n(i) as (select 1 union all select i + 1 from n where i < :count)
       insert into tree_visitors (tree_id, session_key, identity_kind, created_at, updated_at)
       select :treeId, 'filled-' || i, 'other', :now, :now from n`,
      { treeId: tree.id, count: MAX_VISITORS_PER_TREE, now: time.now }
    )
    const answer = { name: 'Brisella Fizzlemoor', identity: { kind: 'other' } }

    // Their first answer: whoever makes room is never kept out by the lack of it.
    const ofTheKeeper = await say(client, tree, passphraseCookieFor(tree), answer)
    const ofAnother = await say(client, tree, passphraseCookieFor(tree), answer)
    const ofAGuest = await say(client, tree, linkCookieFor(tree, invitation.id), answer)

    ofTheKeeper.assertStatus(200)
    ofAnother.assertStatus(200)
    ofAGuest.assertStatus(409)
    ofAGuest.assertBodyContains({ code: 'E_TREE_VISITORS_FULL' })
    const [{ kept }] = await db.from('tree_visitors').where('tree_id', tree.id).count('* as kept')
    assert.equal(kept, MAX_VISITORS_PER_TREE + 2)
  })

  test('test_a_name_keeps_nothing_that_nobody_sees', async ({ client, assert }) => {
    const { tree, cookie } = await visited()
    const identity = { kind: 'other', note: '\u200B\u3164\u{E0041}' }

    // A name of zero width is no name, and neither is a note.
    const unseen = await say(client, tree, cookie, { name: '\u200B\u200D\uFEFF', identity })
    unseen.assertStatus(200)
    unseen.assertBodyContains({ name: null, identity: { kind: 'other', note: null } })
    const piled = `Zel\u200Bpha\u202E\u2028Glim\u{E0041}worth${'\u0336'.repeat(60)}`
    const seen = await say(client, tree, cookie, { name: piled, identity })

    seen.assertStatus(200)
    assert.equal(seen.body().name, `Zelpha Glimworth${'\u0336'.repeat(8)}`)
    assert.equal(await nameOf(client, tree, cookie), `Zelpha Glimworth${'\u0336'.repeat(8)}`)
  })

  test('test_a_tree_keeps_five_thousand_visitors_and_one_more_is_refused', async ({
    client,
    assert,
  }) => {
    const { tree, invitation, cookie } = await visited()
    const other = await servedTree(syntheticTree({ seed: 2 }))
    assert.equal(MAX_VISITORS_PER_TREE, 5000)
    const fill = (treeId: number, count: number) =>
      db.rawQuery(
        `with recursive n(i) as (select 1 union all select i + 1 from n where i < :count)
         insert into tree_visitors (tree_id, session_key, identity_kind, created_at, updated_at)
         select :treeId, 'filled-' || :treeId || '-' || i, 'other', :now, :now from n`,
        { treeId, count, now: time.now }
      )
    await fill(tree.id, 4999)
    await fill(other.id, 50)
    const answer = { name: 'Brisella Fizzlemoor', identity: { kind: 'other' } }

    const last = await say(client, tree, cookie, answer)
    const oneMore = await say(client, tree, linkCookieFor(tree, invitation.id), answer)

    last.assertStatus(200)
    oneMore.assertStatus(409)
    oneMore.assertBody({
      code: 'E_TREE_VISITORS_FULL',
      message: 'Too many visitors of this tree said who they are',
    })
    oneMore.assertHeader('cache-control', 'no-store')
    const [{ kept }] = await db.from('tree_visitors').where('tree_id', tree.id).count('* as kept')
    assert.equal(kept, 5000)
    // Whoever has a record still changes it, and another tree has room of its own.
    const changed = await say(client, tree, cookie, { ...answer, name: 'Zelpha Glimworth' })
    changed.assertStatus(200)
    changed.assertBodyContains({ id: last.body().id, name: 'Zelpha Glimworth' })
    const elsewhere = await say(client, other, passphraseCookieFor(other), answer)
    elsewhere.assertStatus(200)
    // Erasing one makes room.
    const erased = await erase(client, tree, last.body().id, passphraseCookieFor(tree))
    erased.assertStatus(204)
    const again = await say(client, tree, linkCookieFor(tree, invitation.id), answer)
    again.assertStatus(200)
  })

  test('test_what_a_visitor_said_outlives_the_link_they_came_in_with', async ({
    client,
    assert,
  }) => {
    const { tree, invitation, cookie } = await visited()
    const said = await say(client, tree, cookie, {
      name: 'Brisella Fizzlemoor',
      identity: { kind: 'person', personId: SECOND },
    })
    const invitations = await app.container.make(InvitationRegistry)

    await invitations.withdraw(tree, invitation.id)

    const locked = await own(client, tree, cookie)
    locked.assertStatus(404)
    locked.assertBodyContains({ code: 'E_TREE_NOT_FOUND' })
    const kept = await visitors(client, tree, passphraseCookieFor(tree))
    assert.deepEqual(kept.body().visitors, [said.body()])
    // A new passphrase ends every session, and still erases nothing that was said.
    const registry = await app.container.make(TreeRegistry)
    await registry.changePassphrase(tree.slug, 'another long passphrase of the Glimworths')
    await tree.refresh()
    const later = await visitors(client, tree, passphraseCookieFor(tree))
    assert.deepEqual(later.body().visitors, [said.body()])
  })

  test('test_whoever_keeps_the_tree_reads_what_its_visitors_said_last_first_in_pages', async ({
    client,
    assert,
  }) => {
    const [tree, other] = [await servedTree(), await servedTree(syntheticTree({ seed: 2 }))]
    const { invitation } = await inviteTo(tree)
    const rows = await TreeVisitorFactory.merge({ treeId: tree.id }).createMany(49)
    const [early, late] = [
      await TreeVisitorFactory.merge({ treeId: tree.id, updatedAt: 1000 }).create(),
      await TreeVisitorFactory.merge({
        treeId: tree.id,
        invitationId: invitation.id,
        updatedAt: time.now + 10 * HOUR,
      })
        .apply('descendant')
        .create(),
    ]
    await TreeVisitorFactory.merge({ treeId: other.id, name: 'Zelpha Glimworth' }).create()
    const cookie = passphraseCookieFor(tree)

    const first = await visitors(client, tree, cookie)
    const second = await visitors(client, tree, cookie, '?page=2')

    first.assertStatus(200)
    first.assertHeader('cache-control', 'no-store')
    first.assertHeader('x-robots-tag', NO_INDEX)
    const page = first.body() as VisitorPage
    assert.deepInclude(page, { page: 1, perPage: 50, total: 51 })
    assert.lengthOf(page.visitors, 50)
    assert.deepEqual(page.visitors[0], {
      id: late.id,
      invitationId: invitation.id,
      name: late.name,
      side: 'maternal',
      identity: { kind: 'descendant', ancestor: 'S000001', through: 'mf', partner: 'S000002' },
      createdAt: iso(late.createdAt),
      updatedAt: iso(late.updatedAt),
    })
    const moments = page.visitors.map(({ updatedAt }) => updatedAt)
    assert.deepEqual(moments, [...moments].sort().reverse())
    assert.deepEqual(
      second.body().visitors.map(({ id }: VisitorRecord) => id),
      [early.id]
    )
    assert.deepInclude(second.body(), { page: 2, perPage: 50, total: 51 })
    assert.sameMembers(
      [...page.visitors, ...second.body().visitors].map(({ id }) => id),
      [...rows, early, late].map(({ id }) => id)
    )
    // Neither the visitors of another tree nor the key of any session.
    const text = first.text() + second.text()
    assert.notInclude(text, 'Zelpha')
    for (const { sessionKey } of rows) assert.notInclude(text, sessionKey)
    for (const address of ['?page=0', '?page=x', '?page=-1', '?page=1.5']) {
      const response = await visitors(client, tree, cookie, address)
      assert.equal(response.body().page, 1)
    }
    const beyond = await visitors(client, tree, cookie, '?page=7')
    assert.deepEqual(beyond.body(), { visitors: [], page: 7, perPage: 50, total: 51 })
  })

  test('test_whoever_keeps_the_tree_erases_a_visitor_for_good', async ({ client, assert }) => {
    const { tree, cookie } = await visited()
    const other = await servedTree(syntheticTree({ seed: 2 }))
    const said = await say(client, tree, cookie, { name: 'Brisella', identity: { kind: 'other' } })
    const { sessionKey } = await TreeVisitor.findOrFail(said.body().id)
    const note = await TreeFeedbackFactory.merge({ treeId: tree.id, sessionKey }).create()
    const elsewhere = await TreeVisitorFactory.merge({ treeId: other.id }).create()
    const keeper = passphraseCookieFor(tree)

    const erased = await erase(client, tree, said.body().id, keeper)

    erased.assertStatus(204)
    erased.assertHeader('cache-control', 'no-store')
    assert.isNull(await TreeVisitor.find(said.body().id))
    for (const id of [said.body().id, elsewhere.id, 'abc', '0', '1e3', '999999999']) {
      const response = await erase(client, tree, id, keeper)
      response.assertStatus(404)
      response.assertBody({ code: 'E_VISITOR_NOT_FOUND', message: 'There is no such visitor' })
    }
    assert.isNotNull(await TreeVisitor.find(elsewhere.id))
    // What they sent stays, from nobody; and they may say who they are again.
    await note.refresh()
    const notes = await client.get(url(tree.slug, 'feedback')).header('cookie', keeper)
    assert.deepInclude(notes.body().feedback[0], { id: note.id, visitor: null })
    const nothing = await own(client, tree, cookie)
    nothing.assertBody({ visitor: null })
    const again = await say(client, tree, cookie, { name: 'Brisella', identity: { kind: 'other' } })
    again.assertStatus(200)
    assert.notEqual(again.body().id, said.body().id)
  })
})
