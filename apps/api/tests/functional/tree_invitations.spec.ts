import { test } from '@japa/runner'
import type { ApiClient, ApiResponse } from '@japa/api-client'
import app from '@adonisjs/core/services/app'
import { Logger } from '@adonisjs/core/logger'
import db from '@adonisjs/lucid/services/db'
import { INVITATION_TERMS } from '@monkiroots/shared'
import type { CreatedInvitation, InvitationList, InvitationView } from '@monkiroots/shared'
import { syntheticTree } from '@monkiroots/shared/testing'
import { FACTORY_PASSPHRASE, TreeFactory } from '#database/factories/tree_factory'
import { FACTORY_DEVICE_KEY } from '#database/factories/tree_invitation_factory'
import {
  MAX_GUEST_INVITATIONS_PER_DAY,
  MAX_GUEST_INVITATIONS_PER_ROOT_PER_DAY,
  MAX_OPEN_GUEST_INVITATIONS_PER_ROOT,
  MAX_OPEN_GUEST_INVITATIONS_PER_TREE,
  MAX_OPEN_KEEPER_INVITATIONS_PER_TREE,
} from '#domain/invitation_limits'
import { hashSecret, newSecret } from '#domain/oauth/secrets'
import { RedeemLimiter } from '#domain/redeem_limiter'
import { HOURLY_ALLOWANCES, SessionAllowance } from '#domain/session_allowance'
import { UnlockLimiter } from '#domain/unlock_limiter'
import Tree from '#models/tree'
import TreeInvitation from '#models/tree_invitation'
import { Clock } from '#services/clock'
import { InvitationRegistry } from '#services/invitation_registry'
import { TreeRegistry } from '#services/tree_registry'
import { inviteTo, linkCookieFor, passphraseCookieFor } from '#tests/support/invitations'
import {
  previousIsUnlocked,
  previousParseUnlockedTrees,
} from '#tests/support/previous_unlocked_trees'
import { decryptUnlocked, encryptCookieEntries, unlockCookieFor } from '#tests/support/raw_http'
import { TreeFiles } from '#tests/support/tree_files'
import { unmaskedLogger } from '#tests/support/unmasked_logger'

const DAY = 24 * 3600 * 1000
const HOUR = 3600 * 1000
const NO_INDEX = 'noindex, nofollow'
const OTHER_DEVICE_KEY = 'zelpha-device-key-9876543210'
const DEVICE = 'x-device-key'

const url = (slug: string, action = '') => `/api/v1/trees/${slug}${action && `/${action}`}`
const cookieOf = (response: ApiResponse) =>
  (response.header('set-cookie') as unknown as string[])[0].split(';')[0]

/** What two refusals must share for nobody to tell them apart. */
function comparable(response: ApiResponse) {
  const { date, 'x-request-id': id, ...headers } = response.headers()
  return { status: response.status(), headers, body: response.text() }
}

test.group('Tree invitations', (group) => {
  const time = { now: 0, limiter: 0 }
  let files: TreeFiles

  group.each.setup(async () => {
    time.now = Date.now()
    time.limiter = 0
    app.container.swap(Clock, () => ({ now: () => new Date(time.now) }))
    const [redeems, unlocks] = [RedeemLimiter, UnlockLimiter].map(
      (Limiter) => new Limiter(() => time.limiter)
    )
    app.container.swap(RedeemLimiter, () => redeems)
    app.container.swap(UnlockLimiter, () => unlocks)
    const allowance = new SessionAllowance(() => time.limiter)
    app.container.swap(SessionAllowance, () => allowance)
    files = await TreeFiles.create()
    return async () => {
      app.container.restoreAll([Clock, RedeemLimiter, UnlockLimiter, SessionAllowance, Logger])
      await files.remove()
    }
  })

  async function servedTree(data = syntheticTree()): Promise<Tree> {
    const tree = await TreeFactory.merge({ rootPersonId: data.rootPersonId }).create()
    await files.import(tree, data)
    return tree
  }

  const registry = () => app.container.make(InvitationRegistry)
  const rowOf = ({ id }: { id: number }) => TreeInvitation.findOrFail(id)

  async function rowField<Field extends keyof TreeInvitation>(
    invitation: { id: number },
    field: Field
  ): Promise<TreeInvitation[Field]> {
    const row = await rowOf(invitation)
    return row[field]
  }

  /** As `tree:invitations --revoke` does it: whoever made the link. */
  async function ownerWithdraws(tree: Tree, id: number): Promise<number | null> {
    const invitations = await registry()
    return invitations.withdraw(tree, id)
  }

  async function ownerWithdrawsAll(tree: Tree): Promise<number> {
    const invitations = await registry()
    return invitations.withdrawAllOf(tree.id)
  }

  /** Whether that browser may read the tree: the snapshot is what a locked one never gets. */
  async function reads(client: ApiClient, tree: Tree, cookie: string): Promise<boolean> {
    const response: ApiResponse = await client
      .get(url(tree.slug, 'snapshot'))
      .header('cookie', cookie)
    if (response.status() !== 200) response.assertBodyContains({ code: 'E_TREE_NOT_FOUND' })
    return response.status() === 200
  }

  const redeem = (client: ApiClient, tree: { slug: string }, secret: unknown, cookie?: string) => {
    const request = client.post(url(tree.slug, 'invitations/redeem'))
    if (cookie !== undefined) request.header('cookie', cookie)
    return request.json({ secret }) as Promise<ApiResponse>
  }

  const make = (
    client: ApiClient,
    tree: Tree,
    { cookie = unlockCookieFor(tree), key = FACTORY_DEVICE_KEY as string | null } = {}
  ) => {
    const request = client.post(url(tree.slug, 'invitations')).header('cookie', cookie)
    if (key !== null) request.header(DEVICE, key)
    return request.json({}) as Promise<ApiResponse>
  }

  async function makeOne(client: ApiClient, tree: Tree): Promise<CreatedInvitation> {
    const response = await make(client, tree)
    return response.body() as CreatedInvitation
  }

  const list = (client: ApiClient, tree: Tree, key: string, cookie = unlockCookieFor(tree)) =>
    client
      .get(url(tree.slug, 'invitations'))
      .header('cookie', cookie)
      .header(DEVICE, key) as Promise<ApiResponse>

  const withdraw = (
    client: ApiClient,
    tree: Tree,
    id: number | string,
    key: string,
    cookie = unlockCookieFor(tree)
  ) =>
    client
      .delete(url(tree.slug, `invitations/${id}`))
      .header('cookie', cookie)
      .header(DEVICE, key)
      .json({}) as Promise<ApiResponse>

  test('test_a_link_lets_a_device_in_without_the_passphrase', async ({ client, assert }) => {
    const tree = await servedTree()
    const { invitation, secret } = await inviteTo(tree)

    const response = await redeem(client, tree, secret)

    response.assertStatus(200)
    // The summary of an unlocked tree, as the passphrase gets it, without what only its keeper has.
    response.assertBody({
      slug: tree.slug,
      name: tree.name,
      unlocked: true,
      snapshotVersion: 1,
      legendCutoffYear: 1500,
    })
    response.assertHeader('cache-control', 'no-store')
    response.assertHeader('x-robots-tag', NO_INDEX)
    const [cookie] = response.header('set-cookie') as unknown as string[]
    for (const attribute of [/; HttpOnly/i, /; SameSite=Lax/i, /; Path=\/api(;|$)/i]) {
      assert.match(cookie, attribute)
    }
    assert.include(cookie, `Max-Age=${180 * 24 * 3600}`)
    assert.isTrue(await reads(client, tree, cookieOf(response)))
    const row = await rowOf(invitation)
    assert.equal(row.usedCount, 1)
    assert.equal(row.lastUsedAt, time.now)
  })

  test('test_every_link_that_opens_nothing_gets_one_and_the_same_answer', async ({
    client,
    assert,
  }) => {
    const [tree, other] = [await servedTree(), await servedTree(syntheticTree({ seed: 2 }))]
    const ofOther = await inviteTo(other)
    const expired = await inviteTo(tree, ['expired'])
    const usedUp = await inviteTo(tree, ['usedUp'])
    const withdrawn = await inviteTo(tree, ['withdrawn'])
    const ofAnOlderPassphrase = await inviteTo(tree, [], { passphraseGeneration: 'an-older-one' })
    const good = await inviteTo(tree)
    const refused: [string, { slug: string }, unknown][] = [
      ['unknown', tree, newSecret('invitation')],
      ['of another tree', tree, ofOther.secret],
      ['of a tree that does not exist', { slug: 'nobody' }, good.secret],
      ['expired', tree, expired.secret],
      ['used up', tree, usedUp.secret],
      ['withdrawn', tree, withdrawn.secret],
      ['of an older passphrase', tree, ofAnOlderPassphrase.secret],
      ['its hash', tree, hashSecret(good.secret)],
      ['cut short', tree, good.secret.slice(0, -1)],
      ['too long', tree, `${good.secret}A`],
      ['without its prefix', tree, good.secret.slice(6)],
      ['with a space in it', tree, `${good.secret.slice(0, 20)} ${good.secret.slice(20)}`],
      ['in capitals', tree, good.secret.toUpperCase()],
      ['empty', tree, ''],
      ['missing', tree, undefined],
      ['null', tree, null],
      ['a number', tree, 7],
      ['a list', tree, [good.secret]],
      ['an object', tree, { secret: good.secret }],
      ['very long', tree, 'x'.repeat(100_000)],
    ]

    const answers = new Map<string, ReturnType<typeof comparable>>()
    for (const [name, where, secret] of refused) {
      // A refusal counts, and the sixth of a minute would be another answer.
      time.limiter += 60_000
      answers.set(name, comparable(await redeem(client, where, secret)))
    }

    const first = answers.get('unknown')!
    assert.equal(first.status, 404)
    assert.deepEqual(JSON.parse(first.body), {
      code: 'E_INVITATION_NOT_FOUND',
      message: 'There is no such invitation',
    })
    assert.equal(first.headers['cache-control'], 'no-store')
    assert.equal(first.headers['x-robots-tag'], NO_INDEX)
    assert.isUndefined(first.headers['set-cookie'])
    for (const [name, answer] of answers) assert.deepEqual(answer, first, name)
    for (const { invitation } of [ofOther, expired, withdrawn, ofAnOlderPassphrase, good]) {
      assert.equal(await rowField(invitation, 'usedCount'), 0)
    }
  })

  test('test_the_secret_is_read_from_the_body_and_never_from_the_address', async ({
    client,
    assert,
  }) => {
    const tree = await servedTree()
    const { invitation, secret } = await inviteTo(tree)

    const response = await client
      .post(`${url(tree.slug, 'invitations/redeem')}?secret=${secret}`)
      .json({})

    response.assertStatus(404)
    response.assertBodyContains({ code: 'E_INVITATION_NOT_FOUND' })
    assert.equal(await rowField(invitation, 'usedCount'), 0)
  })

  test('test_a_link_opens_fifty_times_and_no_more', async ({ client, assert }) => {
    const tree = await servedTree()
    const { invitation, secret } = await inviteTo(tree)
    assert.equal(invitation.maxUses, 50)
    await invitation.merge({ usedCount: 49 }).save()

    const last = await redeem(client, tree, secret)
    const oneMore = await redeem(client, tree, secret)

    last.assertStatus(200)
    oneMore.assertStatus(404)
    assert.equal(await rowField(invitation, 'usedCount'), 50)
    // Whoever came in stays: the uses limit new entries only.
    assert.isTrue(await reads(client, tree, cookieOf(last)))
  })

  test('test_a_burst_cannot_use_a_link_more_often_than_it_allows', async ({ client, assert }) => {
    const tree = await servedTree()
    const { invitation, secret } = await inviteTo(tree, [], { usedCount: 47 })

    const responses = await Promise.all(
      Array.from({ length: 8 }, () => redeem(client, tree, secret))
    )

    assert.lengthOf(
      responses.filter((response) => response.status() === 200),
      3
    )
    assert.equal(await rowField(invitation, 'usedCount'), 50)
  })

  test('test_a_link_expires_thirty_days_after_it_was_made', async ({ client, assert }) => {
    const tree = await servedTree()
    const made = await make(client, tree)
    made.assertStatus(201)
    const { secret } = made.body() as CreatedInvitation

    time.now += 30 * DAY - 1000
    const inTime = await redeem(client, tree, secret)
    time.now += 1000
    const late = await redeem(client, tree, secret)

    inTime.assertStatus(200)
    late.assertStatus(404)
    // Whoever came in stays: the expiry limits new entries only.
    time.now += 100 * DAY
    assert.isTrue(await reads(client, tree, cookieOf(inTime)))
  })

  test('test_a_device_that_opens_its_link_again_is_not_counted_twice', async ({
    client,
    assert,
  }) => {
    const tree = await servedTree()
    const { invitation, secret } = await inviteTo(tree)
    const first = await redeem(client, tree, secret)
    const cookie = cookieOf(first)

    for (let again = 0; again < 4; again++) {
      const response = await redeem(client, tree, secret, cookie)

      response.assertStatus(200)
      response.assertBodyContains({ slug: tree.slug, unlocked: true })
      // The session is the one it had: opening the link again makes it no longer.
      assert.isUndefined(response.header('set-cookie'))
    }
    assert.equal(await rowField(invitation, 'usedCount'), 1)

    // Also once the link lets nobody else in.
    time.now += 31 * DAY
    const later = await redeem(client, tree, secret, cookie)
    later.assertStatus(200)
    const stranger = await redeem(client, tree, secret)
    stranger.assertStatus(404)
    assert.equal(await rowField(invitation, 'usedCount'), 1)
  })

  test('test_a_device_that_has_the_passphrase_keeps_its_session_and_costs_no_use', async ({
    client,
    assert,
  }) => {
    const tree = await servedTree()
    const { invitation, secret } = await inviteTo(tree)
    const cookie = unlockCookieFor(tree)

    const response = await redeem(client, tree, secret, cookie)

    response.assertStatus(200)
    assert.isUndefined(response.header('set-cookie'))
    assert.equal(await rowField(invitation, 'usedCount'), 0)
    // It did not become a session of the link, which would end with the link.
    await ownerWithdraws(tree, invitation.id)
    assert.isTrue(await reads(client, tree, cookie))
    // A link that lets nobody in is refused to it as to anybody.
    const refused = await redeem(client, tree, secret, cookie)
    refused.assertStatus(404)
  })

  test('test_a_device_inside_through_one_link_moves_to_the_link_it_opens_next', async ({
    client,
    assert,
  }) => {
    const tree = await servedTree()
    const [first, second] = [await inviteTo(tree), await inviteTo(tree)]
    const cookie = cookieOf(await redeem(client, tree, first.secret))

    const response = await redeem(client, tree, second.secret, cookie)

    response.assertStatus(200)
    assert.equal(await rowField(second.invitation, 'usedCount'), 1)
    const moved = cookieOf(response)
    await ownerWithdraws(tree, first.invitation.id)
    assert.isTrue(await reads(client, tree, moved))
    await ownerWithdraws(tree, second.invitation.id)
    assert.isFalse(await reads(client, tree, moved))
  })

  test('test_links_that_open_nothing_are_limited_like_wrong_passphrases_and_counted_apart', async ({
    client,
  }) => {
    const tree = await servedTree()
    const { secret } = await inviteTo(tree)
    for (let attempt = 0; attempt < 5; attempt++) {
      const response = await redeem(client, tree, newSecret('invitation'))
      response.assertStatus(404)
    }
    time.limiter += 20_000

    const sixth = await redeem(client, tree, newSecret('invitation'))
    const right = await redeem(client, tree, secret)
    const passphrase = await client
      .post(url(tree.slug, 'unlock'))
      .json({ passphrase: FACTORY_PASSPHRASE })

    sixth.assertStatus(429)
    sixth.assertBodyContains({ code: 'E_TOO_MANY_REQUESTS' })
    sixth.assertHeader('retry-after', '40')
    // A limited client is refused even with a link that works.
    right.assertStatus(429)
    // The wrong links took nothing from the count of the passphrases.
    passphrase.assertStatus(200)
    time.limiter += 60_000
    const later = await redeem(client, tree, secret)
    later.assertStatus(200)
  })

  test('test_wrong_passphrases_take_nothing_from_the_count_of_the_links', async ({ client }) => {
    const tree = await servedTree()
    const { secret } = await inviteTo(tree)
    for (let attempt = 0; attempt < 6; attempt++) {
      await client.post(url(tree.slug, 'unlock')).json({ passphrase: 'not the passphrase' })
    }

    const response = await redeem(client, tree, secret)

    response.assertStatus(200)
  })

  test('test_links_that_work_are_never_limited', async ({ client }) => {
    const tree = await servedTree()
    const { secret } = await inviteTo(tree)
    for (let attempt = 0; attempt < 8; attempt++) {
      const response = await redeem(client, tree, secret)
      response.assertStatus(200)
    }
  })

  test('test_a_burst_of_wrong_links_cannot_outrun_the_limit', async ({ client, assert }) => {
    const tree = await servedTree()

    const responses = await Promise.all(
      Array.from({ length: 12 }, () => redeem(client, tree, newSecret('invitation')))
    )

    assert.lengthOf(
      responses.filter((response) => response.status() === 404),
      5
    )
  })

  test('test_no_other_site_can_{$self}_an_invitation')
    .with(['redeem', 'make', 'withdraw'] as const)
    .run(async ({ client, assert }, action) => {
      const tree = await servedTree()
      const { invitation, secret } = await inviteTo(tree)
      const send = (headers: Record<string, string>, asForm = false) => {
        const request =
          action === 'redeem'
            ? client.post(url(tree.slug, 'invitations/redeem'))
            : action === 'make'
              ? client.post(url(tree.slug, 'invitations'))
              : client.delete(url(tree.slug, `invitations/${invitation.id}`))
        request.header('cookie', unlockCookieFor(tree)).header(DEVICE, FACTORY_DEVICE_KEY)
        for (const [name, value] of Object.entries(headers)) request.header(name, value)
        const body = { secret }
        return asForm ? request.form(body) : request.json(body)
      }

      const fromElsewhere: Record<string, string>[] = [
        { 'sec-fetch-site': 'cross-site' },
        { origin: 'https://example.org' },
      ]
      for (const headers of fromElsewhere) {
        const response = await send(headers)
        response.assertStatus(403)
        response.assertBodyContains({ code: 'E_CROSS_SITE_REQUEST' })
        assert.isUndefined(response.header('set-cookie'))
      }
      const form = await send({}, true)
      form.assertStatus(415)
      form.assertBodyContains({ code: 'E_UNSUPPORTED_MEDIA_TYPE' })
      const row = await rowOf(invitation)
      assert.equal(row.usedCount, 0)
      assert.isNull(row.withdrawnAt)
      assert.lengthOf(await TreeInvitation.all(), 1)
    })

  test('test_the_secret_reaches_no_log_no_answer_and_no_table', async ({ client, assert }) => {
    const tree = await servedTree()
    const { logger, lines } = unmaskedLogger()
    app.container.swap(Logger, () => logger)
    const made = await make(client, tree)
    const { secret } = made.body() as CreatedInvitation
    assert.match(secret, /^mr_in_[A-Za-z0-9_-]{43}$/)
    const body = (text: string) =>
      client
        .post(url(tree.slug, 'invitations/redeem'))
        .header('content-type', 'application/json')
        .setup((request) => {
          request.request.send(text)
        })

    const tries = [
      () => redeem(client, tree, secret),
      () => redeem(client, { slug: 'nobody' }, secret),
      () => redeem(client, tree, `${secret}x`),
      () => redeem(client, tree, { secret }),
      () => redeem(client, tree, [secret]),
      // Not JSON at all, or no object: the parser quotes what it could not read.
      () => body(`{"secret":"${secret}`),
      () => body(`"${secret}"`),
      () => body(`["${secret}"]`),
      () => body(secret),
      async () => {
        await ownerWithdrawsAll(tree)
        return redeem(client, tree, secret)
      },
      () => list(client, tree, FACTORY_DEVICE_KEY),
    ]
    const answers: ApiResponse[] = []
    for (const attempt of tries) {
      // A refusal counts, and the sixth of a minute would be another answer.
      time.limiter += 60_000
      answers.push(await attempt())
    }

    assert.deepEqual(
      answers.map((answer) => answer.status()),
      [200, 404, 404, 404, 404, 400, 422, 404, 422, 404, 200]
    )
    for (const answer of answers) {
      assert.notInclude(answer.text(), secret)
      assert.notInclude(JSON.stringify(answer.headers()), secret)
    }
    // What is logged of a link: the tree, its number and how it ended.
    assert.isAbove(lines.length, 5)
    assert.notInclude(lines.join(''), secret)
    assert.notInclude(lines.join(''), 'mr_in_')
    const stored = JSON.stringify(await db.from('tree_invitations'))
    assert.notInclude(stored, secret)
    assert.notInclude(stored, 'mr_in_')
    assert.include(stored, hashSecret(secret))
  })

  test('test_a_log_line_of_a_link_says_the_tree_its_number_and_how_it_ended', async ({
    client,
    assert,
  }) => {
    const tree = await servedTree()
    const { invitation, secret } = await inviteTo(tree)
    const expired = await inviteTo(tree, ['expired'])
    const { logger, lines } = unmaskedLogger()
    app.container.swap(Logger, () => logger)

    const cookie = cookieOf(await redeem(client, tree, secret))
    await redeem(client, tree, secret, cookie)
    await redeem(client, tree, expired.secret)
    await redeem(client, { slug: 'nobody' }, 'x')

    const logged = lines.map((line) => {
      const { msg, invitation: said } = JSON.parse(line)
      return { msg, ...said }
    })
    assert.deepEqual(logged, [
      { msg: 'invitation redeem', tree: tree.id, id: invitation.id, outcome: 'entered' },
      { msg: 'invitation redeem', tree: tree.id, id: invitation.id, outcome: 'already_inside' },
      { msg: 'invitation redeem', tree: tree.id, id: expired.invitation.id, outcome: 'expired' },
      { msg: 'invitation redeem', tree: null, id: null, outcome: 'unknown' },
    ])
  })

  test('test_a_link_keeps_nothing_about_who_opens_it', async ({ client, assert }) => {
    const tree = await servedTree()
    const columns = await db.rawQuery("select name from pragma_table_info('tree_invitations')")
    assert.sameMembers(
      columns.map(({ name }: { name: string }) => name),
      [
        ...['id', 'tree_id', 'secret_hash', 'passphrase_generation', 'maker_key_hash'],
        ...['parent_invitation_id', 'root_invitation_id', 'max_uses', 'used_count', 'last_used_at'],
        ...['withdrawn_at', 'expires_at', 'created_at'],
      ]
    )

    const made = await client
      .post(url(tree.slug, 'invitations'))
      .header('cookie', unlockCookieFor(tree))
      .header(DEVICE, FACTORY_DEVICE_KEY)
      .header('user-agent', 'Quimbo Browser 9')
      .header('accept-language', 'xx-QUIMBO')
      .json({ kind: 'person', about: { you: 'S000001' }, name: 'Zelpha Glimworth' })
    made.assertStatus(201)
    const visit = await client
      .post(url(tree.slug, 'invitations/redeem'))
      .header('user-agent', 'Quimbo Browser 9')
      .header('accept-language', 'xx-QUIMBO')
      .json({ secret: made.body().secret, name: 'Zelpha Glimworth' })
    visit.assertStatus(200)

    const stored = JSON.stringify(await db.from('tree_invitations'))
    for (const text of ['Quimbo', 'QUIMBO', 'Zelpha', 'S000001', '127.0.0.1', FACTORY_DEVICE_KEY]) {
      assert.notInclude(stored, text)
    }
    assert.lengthOf(await db.from('tree_visitors'), 0)
  })

  test('test_a_session_from_a_link_tells_no_address_for_assistants', async ({ client, assert }) => {
    const tree = await TreeFactory.merge({ assistantsAllowed: true }).create()
    const { secret } = await inviteTo(tree)

    const entered = await redeem(client, tree, secret)
    const summary = await client.get(url(tree.slug)).header('cookie', cookieOf(entered))
    const withPassphrase = await client.get(url(tree.slug)).header('cookie', unlockCookieFor(tree))

    assert.isTrue(summary.body().unlocked)
    assert.notProperty(summary.body(), 'connectorUrl')
    assert.notProperty(entered.body(), 'connectorUrl')
    assert.property(withPassphrase.body(), 'connectorUrl')
  })

  test('test_a_withdrawn_invitation_locks_the_devices_that_came_in_with_it', async ({
    client,
    assert,
  }) => {
    const tree = await servedTree()
    const { invitation, secret } = await inviteTo(tree)
    const [phone, laptop] = [
      cookieOf(await redeem(client, tree, secret)),
      cookieOf(await redeem(client, tree, secret)),
    ]
    const untouched = await inviteTo(tree)
    const other = cookieOf(await redeem(client, tree, untouched.secret))
    assert.isTrue(await reads(client, tree, phone))

    const response = await withdraw(client, tree, invitation.id, FACTORY_DEVICE_KEY)

    response.assertStatus(204)
    assert.isFalse(await reads(client, tree, phone))
    assert.isFalse(await reads(client, tree, laptop))
    const summary = await client.get(url(tree.slug)).header('cookie', phone)
    summary.assertBodyContains({ unlocked: false, snapshotVersion: null, legendCutoffYear: null })
    // And it lets nobody else in, nor the same device again.
    const again = await redeem(client, tree, secret, phone)
    again.assertStatus(404)
    assert.isTrue(await reads(client, tree, other))
    assert.isTrue(await reads(client, tree, unlockCookieFor(tree)))
  })

  test('test_withdrawing_a_link_locks_whoever_came_in_through_the_links_made_from_it', async ({
    client,
    assert,
  }) => {
    const tree = await servedTree()
    const session = async (secret: string) => cookieOf(await redeem(client, tree, secret))
    const madeBy = async (cookie: string, key: string) => {
      const response = await make(client, tree, { cookie, key })
      response.assertStatus(201)
      return response.body() as CreatedInvitation
    }
    // The owner invites a cousin, who invites a child, who invites a friend.
    const first = await madeBy(unlockCookieFor(tree), FACTORY_DEVICE_KEY)
    const cousin = await session(first.secret)
    const second = await madeBy(cousin, 'cousin-device-key-0123456789')
    const child = await session(second.secret)
    const third = await madeBy(child, 'child-device-key-01234567890')
    const friend = await session(third.secret)
    const apart = await madeBy(unlockCookieFor(tree), FACTORY_DEVICE_KEY)
    const neighbour = await session(apart.secret)
    assert.equal(await rowField(second.invitation, 'parentInvitationId'), first.invitation.id)
    assert.equal(await rowField(third.invitation, 'parentInvitationId'), second.invitation.id)

    const response = await withdraw(
      client,
      tree,
      second.invitation.id,
      'cousin-device-key-0123456789',
      cousin
    )

    response.assertStatus(204)
    assert.isTrue(await reads(client, tree, cousin))
    assert.isFalse(await reads(client, tree, child))
    assert.isFalse(await reads(client, tree, friend))
    assert.isTrue(await reads(client, tree, neighbour))
    assert.equal(await rowField(third.invitation, 'withdrawnAt'), time.now)
    const unused = await redeem(client, tree, third.secret)
    unused.assertStatus(404)

    // From the top, the rest of the line goes too, and nothing beside it.
    await withdraw(client, tree, first.invitation.id, FACTORY_DEVICE_KEY)
    assert.isFalse(await reads(client, tree, cousin))
    assert.isTrue(await reads(client, tree, neighbour))
  })

  test('test_a_link_made_from_a_withdrawn_link_is_never_born', async ({ client, assert }) => {
    const tree = await servedTree()
    const { invitation, secret } = await inviteTo(tree)
    const cookie = cookieOf(await redeem(client, tree, secret))
    await ownerWithdraws(tree, invitation.id)

    const response = await make(client, tree, { cookie })

    response.assertStatus(404)
    response.assertBodyContains({ code: 'E_TREE_NOT_FOUND' })
    assert.lengthOf(await TreeInvitation.all(), 1)
  })

  test('test_changing_the_passphrase_withdraws_every_link_and_ends_their_sessions', async ({
    client,
    assert,
  }) => {
    const [tree, other] = [await servedTree(), await servedTree(syntheticTree({ seed: 2 }))]
    const { invitation, secret } = await inviteTo(tree)
    const unused = await inviteTo(tree)
    const ofOther = await inviteTo(other)
    const cookie = cookieOf(await redeem(client, tree, secret))
    const elsewhere = cookieOf(await redeem(client, other, ofOther.secret))

    const trees = await app.container.make(TreeRegistry)
    const changed = await trees.changePassphrase(tree.slug, 'brisella hums at noon')

    assert.isFalse(await reads(client, tree, cookie))
    for (const { secret: old } of [{ secret }, unused]) {
      const response = await redeem(client, tree, old)
      response.assertStatus(404)
    }
    for (const row of [invitation, unused.invitation]) {
      assert.equal(await rowField(row, 'withdrawnAt'), time.now)
    }
    assert.isNull(await rowField(ofOther.invitation, 'withdrawnAt'))
    assert.isTrue(await reads(client, other, elsewhere))
    // A session that names the link under the new passphrase opens nothing either.
    assert.isFalse(await reads(client, tree, linkCookieFor(changed, invitation.id)))
    // New links work under the new passphrase.
    const made = await make(client, changed)
    const fresh = await redeem(client, changed, made.body().secret)
    fresh.assertStatus(200)
  })

  test('test_a_session_from_a_link_of_another_tree_opens_nothing', async ({ client, assert }) => {
    const [tree, other] = [await servedTree(), await servedTree(syntheticTree({ seed: 2 }))]
    const ofOther = await inviteTo(other)

    assert.isTrue(await reads(client, other, linkCookieFor(other, ofOther.invitation.id)))
    assert.isFalse(await reads(client, tree, linkCookieFor(tree, ofOther.invitation.id)))
    assert.isFalse(await reads(client, tree, linkCookieFor(tree, 999_999)))
  })

  test('test_a_session_from_a_link_ends_after_180_days_like_any_other', async ({
    client,
    assert,
  }) => {
    const tree = await servedTree()
    const { secret } = await inviteTo(tree)
    const cookie = cookieOf(await redeem(client, tree, secret))

    time.now += 179 * DAY
    assert.isTrue(await reads(client, tree, cookie))
    time.now += 2 * DAY
    assert.isFalse(await reads(client, tree, cookie))
  })

  test('test_anybody_inside_makes_a_link_and_is_told_its_secret_once', async ({
    client,
    assert,
  }) => {
    const tree = await servedTree()

    const response = await make(client, tree)

    response.assertStatus(201)
    response.assertHeader('cache-control', 'no-store')
    response.assertHeader('x-robots-tag', NO_INDEX)
    const { invitation, secret } = response.body() as CreatedInvitation
    const row = await TreeInvitation.findOrFail(invitation.id)
    assert.deepEqual(invitation, {
      id: row.id,
      createdAt: new Date(time.now).toISOString(),
      expiresAt: new Date(time.now + 30 * DAY).toISOString(),
      usedCount: 0,
      maxUses: 50,
      lastUsedAt: null,
      withdrawnAt: null,
      state: 'open',
    })
    assert.deepEqual(Object.keys(response.body()).sort(), ['invitation', 'secret'])
    assert.equal(row.treeId, tree.id)
    assert.equal(row.secretHash, hashSecret(secret))
    assert.equal(row.makerKeyHash, hashSecret(FACTORY_DEVICE_KEY))
    assert.equal(row.passphraseGeneration, tree.passphraseGeneration)
    assert.isNull(row.parentInvitationId)
    assert.equal(row.expiresAt - row.createdAt, INVITATION_TERMS.lifetimeMs)
    const entered = await redeem(client, tree, secret)
    entered.assertStatus(200)
  })

  test('test_whoever_came_in_through_a_link_may_invite_others', async ({ client, assert }) => {
    const tree = await servedTree()
    const { invitation, secret } = await inviteTo(tree)
    const cookie = cookieOf(await redeem(client, tree, secret))

    const response = await make(client, tree, { cookie, key: OTHER_DEVICE_KEY })

    response.assertStatus(201)
    const made = response.body() as CreatedInvitation
    assert.equal(await rowField(made.invitation, 'parentInvitationId'), invitation.id)
    const guest = await redeem(client, tree, made.secret)
    guest.assertStatus(200)
  })

  test('test_a_locked_device_makes_lists_and_withdraws_nothing: {$self}')
    .with(['no cookie', 'the cookie of another tree', 'a tree that does not exist'] as const)
    .run(async ({ client, assert }, how) => {
      const [tree, other] = [await servedTree(), await servedTree(syntheticTree({ seed: 2 }))]
      const { invitation } = await inviteTo(tree)
      const cookie = how === 'no cookie' ? '' : unlockCookieFor(other)
      const where = how === 'a tree that does not exist' ? ({ slug: 'nobody' } as Tree) : tree

      const responses = [
        await make(client, where, { cookie }),
        await list(client, where, FACTORY_DEVICE_KEY, cookie),
        await withdraw(client, where, invitation.id, FACTORY_DEVICE_KEY, cookie),
        // Before anything else is looked at: a locked device learns nothing more.
        await make(client, where, { cookie, key: null }),
      ]

      for (const response of responses) {
        response.assertStatus(404)
        response.assertBody({ code: 'E_TREE_NOT_FOUND', message: 'There is no such tree' })
      }
      assert.lengthOf(await TreeInvitation.all(), 1)
      assert.isNull(await rowField(invitation, 'withdrawnAt'))
    })

  test('test_making_listing_and_withdrawing_need_the_key_of_the_device: {$i}')
    .with([
      null,
      '',
      'short',
      'x'.repeat(129),
      'with spaces in the device key 01',
      'ñandú-device-key-0123456789',
    ])
    .run(async ({ client, assert }, key) => {
      const tree = await servedTree()
      const { invitation } = await inviteTo(tree)
      const cookie = unlockCookieFor(tree)
      const send = (request: any) => {
        request.header('cookie', cookie)
        if (key !== null) request.header(DEVICE, encodeURI(key))
        return request
      }

      const responses: ApiResponse[] = [
        await send(client.post(url(tree.slug, 'invitations'))).json({}),
        await send(client.get(url(tree.slug, 'invitations'))),
        await send(client.delete(url(tree.slug, `invitations/${invitation.id}`))).json({}),
      ]

      for (const response of responses) {
        response.assertStatus(400)
        response.assertBodyContains({ code: 'E_DEVICE_KEY_REQUIRED' })
      }
      assert.lengthOf(await TreeInvitation.all(), 1)
      assert.isNull(await rowField(invitation, 'withdrawnAt'))
    })

  test('test_the_key_of_the_device_is_never_read_from_the_address', async ({ client }) => {
    const tree = await servedTree()

    const response = await client
      .get(
        `${url(tree.slug, 'invitations')}?deviceKey=${FACTORY_DEVICE_KEY}&x-device-key=${FACTORY_DEVICE_KEY}`
      )
      .header('cookie', unlockCookieFor(tree))

    response.assertStatus(400)
  })

  test('test_a_session_makes_twenty_links_in_an_hour_and_no_more', async ({ client, assert }) => {
    const tree = await servedTree()
    assert.equal(HOURLY_ALLOWANCES.invitations, 20)
    const cookie = unlockCookieFor(tree)
    for (let made = 0; made < 20; made++) {
      const response = await make(client, tree, { cookie })
      response.assertStatus(201)
      time.limiter += 60_000
    }
    // Withdrawing gives nothing back: it is what was made that counts.
    await ownerWithdrawsAll(tree)

    // Another key of the device is the same session.
    const oneMore = await make(client, tree, { cookie, key: OTHER_DEVICE_KEY })
    const anotherSession = await make(client, tree, { cookie: passphraseCookieFor(tree) })

    oneMore.assertStatus(429)
    oneMore.assertBody({
      code: 'E_TOO_MANY_INVITATIONS',
      message: 'Too many links were made here, try again later',
    })
    // The first one was made 20 minutes ago, and leaves the hour in 40.
    oneMore.assertHeader('retry-after', String(40 * 60))
    anotherSession.assertStatus(201)
    time.limiter += 40 * 60_000
    const later = await make(client, tree, { cookie })
    later.assertStatus(201)
  })

  /** Rows written straight into the table: links that some devices made two days ago. */
  async function fill(tree: Tree, count: number, attributes: Record<string, unknown> = {}) {
    const rows = Array.from({ length: count }, (_, index) => ({
      tree_id: tree.id,
      secret_hash: hashSecret(`filled ${tree.id} ${index} ${JSON.stringify(attributes)}`),
      passphrase_generation: tree.passphraseGeneration,
      maker_key_hash: hashSecret(`device ${index}`),
      max_uses: 50,
      // Used up is neither withdrawn nor expired: it counts.
      used_count: index % 2 === 0 ? 50 : 0,
      expires_at: time.now + 28 * DAY,
      created_at: time.now - 2 * DAY,
      ...attributes,
    }))
    // SQLite takes a few hundred rows in one statement, and no more.
    for (let from = 0; from < rows.length; from += 100) {
      await db.table('tree_invitations').multiInsert(rows.slice(from, from + 100))
    }
  }

  test('test_a_tree_holds_a_hundred_open_links_made_with_the_passphrase', async ({
    client,
    assert,
  }) => {
    const [tree, other] = [await servedTree(), await servedTree(syntheticTree({ seed: 2 }))]
    assert.equal(MAX_OPEN_KEEPER_INVITATIONS_PER_TREE, 100)
    await fill(tree, 99)
    const { invitation } = await inviteTo(tree, ['withdrawn'])
    await inviteTo(tree, ['expired'])
    await inviteTo(other)
    // Whatever the guests made is counted apart: they never fill the pool of the keeper.
    await fill(tree, 100, guestsOf(invitation))
    // Links of a passphrase of before open nothing, also when no version marked them.
    await fill(tree, 100, { passphrase_generation: 'an-older-one' })

    const last = await make(client, tree)
    const oneMore = await make(client, tree, { key: OTHER_DEVICE_KEY })

    last.assertStatus(201)
    oneMore.assertStatus(409)
    oneMore.assertBody({
      code: 'E_TREE_INVITATIONS_FULL',
      message: 'This tree has too many links: withdraw one first',
    })
    assert.isUndefined(oneMore.header('retry-after'))
    // Withdrawing one makes room.
    const freed = await withdraw(client, tree, last.body().invitation.id, FACTORY_DEVICE_KEY)
    freed.assertStatus(204)
    const again = await make(client, tree, { key: OTHER_DEVICE_KEY })
    again.assertStatus(201)
    // And so does time.
    time.now += 29 * DAY
    const afterTheyExpired = await make(client, tree)
    afterTheyExpired.assertStatus(201)
  })

  /** What a row says of a link made by somebody who came in through `root` itself. */
  const guestsOf = ({ id }: { id: number }) => ({
    parent_invitation_id: id,
    root_invitation_id: id,
  })

  /** Links made with the passphrase, each the root of a line of guests. */
  async function roots(tree: Tree, count: number): Promise<TreeInvitation[]> {
    const made: TreeInvitation[] = []
    for (let index = 0; index < count; index++) {
      const { invitation } = await inviteTo(tree)
      made.push(invitation)
    }
    return made
  }

  test('test_a_link_remembers_the_link_made_with_the_passphrase_that_it_descends_from', async ({
    client,
    assert,
  }) => {
    const tree = await servedTree()
    const ofTheKeeper = await makeOne(client, tree)
    const guest = linkCookieFor(tree, ofTheKeeper.invitation.id)

    const first = await make(client, tree, { cookie: guest })
    const below = linkCookieFor(tree, first.body().invitation.id)
    const second = await make(client, tree, { cookie: below })
    const third = await make(client, tree, {
      cookie: linkCookieFor(tree, second.body().invitation.id),
    })

    assert.isNull(await rowField(ofTheKeeper.invitation, 'rootInvitationId'))
    for (const made of [first, second, third]) {
      made.assertStatus(201)
      assert.equal(
        await rowField(made.body().invitation, 'rootInvitationId'),
        ofTheKeeper.invitation.id
      )
    }
    // No answer says it: a link tells nothing about who invited whom.
    assert.notProperty(third.body().invitation, 'rootInvitationId')
    assert.notInclude(third.text(), 'root')
  })

  test('test_the_guests_of_one_link_make_twenty_links_in_a_day_whatever_their_sessions', async ({
    client,
    assert,
  }) => {
    const tree = await servedTree()
    assert.equal(MAX_GUEST_INVITATIONS_PER_ROOT_PER_DAY, 20)
    const [mine, theirs] = await roots(tree, 2)
    // A link gives fifty sessions, each with an allowance of its own for the hour.
    const session = () => linkCookieFor(tree, mine.id)
    const made: number[] = []
    for (let count = 0; count < 20; count++) {
      const response = await make(client, tree, { cookie: session() })
      response.assertStatus(201)
      made.push(response.body().invitation.id)
      time.now += 60_000
    }
    // Withdrawing gives nothing back to a guest: it is what was made that counts.
    await db.from('tree_invitations').whereIn('id', made.slice(0, 19)).update({
      withdrawn_at: time.now,
    })

    const oneMore = await make(client, tree, { cookie: session() })
    // Whoever came in through one of those links is of the same line.
    const fromBelow = await make(client, tree, { cookie: linkCookieFor(tree, made[19]) })
    const ofAnotherLine = await make(client, tree, { cookie: linkCookieFor(tree, theirs.id) })
    const ofTheKeeper = await make(client, tree)

    for (const refused of [oneMore, fromBelow]) {
      refused.assertStatus(429)
      refused.assertBody({
        code: 'E_TOO_MANY_GUEST_INVITATIONS',
        message: 'The guests of this tree made too many links today',
      })
      // The first one was made 20 minutes ago.
      refused.assertHeader('retry-after', String(24 * 3600 - 1200))
      refused.assertHeader('cache-control', 'no-store')
    }
    // One guest spends the share of their line, and of nobody else.
    ofAnotherLine.assertStatus(201)
    ofTheKeeper.assertStatus(201)
    time.now += 24 * HOUR - 20 * 60_000 - 1
    const stillTooEarly = await make(client, tree, { cookie: session() })
    stillTooEarly.assertStatus(429)
    stillTooEarly.assertHeader('retry-after', '1')
    time.now += 1
    const later = await make(client, tree, { cookie: session() })
    later.assertStatus(201)
  })

  test('test_the_guests_of_a_tree_make_thirty_links_in_a_day_between_their_lines', async ({
    client,
    assert,
  }) => {
    const [tree, other] = [await servedTree(), await servedTree(syntheticTree({ seed: 2 }))]
    assert.equal(MAX_GUEST_INVITATIONS_PER_DAY, 30)
    const [first, second, third, fourth] = await roots(tree, 4)
    const [elsewhere] = await roots(other, 1)
    const today = (minutesAgo: number) => ({ created_at: time.now - minutesAgo * 60_000 })
    await fill(tree, 10, { ...guestsOf(first), ...today(30) })
    await fill(tree, 10, { ...guestsOf(second), ...today(20) })
    await fill(tree, 9, { ...guestsOf(third), ...today(10) })
    await fill(other, 10, { ...guestsOf(elsewhere), ...today(40) })
    // What a line made on another day is not of today, for the line or for the tree.
    await fill(tree, 15, guestsOf(fourth))
    const guest = () => linkCookieFor(tree, fourth.id)

    const last = await make(client, tree, { cookie: linkCookieFor(tree, third.id) })
    const oneMore = await make(client, tree, { cookie: guest() })
    const ofTheKeeper = await make(client, tree)

    last.assertStatus(201)
    // The line of this guest made nothing today: it is the tree that made thirty.
    oneMore.assertStatus(429)
    oneMore.assertBodyContains({ code: 'E_TOO_MANY_GUEST_INVITATIONS' })
    oneMore.assertHeader('retry-after', String(23.5 * 3600))
    ofTheKeeper.assertStatus(201)
    // Withdrawing the root of a line takes what its guests made out of the day of the others.
    assert.equal(await ownerWithdraws(tree, first.id), 11)
    const afterTheLineWasWithdrawn = await make(client, tree, { cookie: guest() })
    afterTheLineWasWithdrawn.assertStatus(201)
    const row = await rowOf(afterTheLineWasWithdrawn.body().invitation)
    assert.equal(row.rootInvitationId, fourth.id)
  })

  test('test_the_guests_of_one_link_hold_fifty_open_links', async ({ client, assert }) => {
    const tree = await servedTree()
    assert.equal(MAX_OPEN_GUEST_INVITATIONS_PER_ROOT, 50)
    const [mine, theirs] = await roots(tree, 2)
    const cookie = linkCookieFor(tree, mine.id)
    await fill(tree, 49, guestsOf(mine))
    await fill(tree, 5, { ...guestsOf(mine), withdrawn_at: time.now })
    await fill(tree, 5, { ...guestsOf(mine), expires_at: time.now })
    await fill(tree, 20, { ...guestsOf(mine), passphrase_generation: 'an-older-one' })
    await fill(tree, 45, guestsOf(theirs))

    const last = await make(client, tree, { cookie })
    const oneMore = await make(client, tree, { cookie })
    const fromBelow = await make(client, tree, {
      cookie: linkCookieFor(tree, last.body().invitation.id),
    })
    const ofAnotherLine = await make(client, tree, { cookie: linkCookieFor(tree, theirs.id) })
    const ofTheKeeper = await make(client, tree)

    last.assertStatus(201)
    for (const refused of [oneMore, fromBelow]) {
      refused.assertStatus(409)
      refused.assertBody({
        code: 'E_GUEST_INVITATIONS_FULL',
        message: 'The guests of this tree have too many links open',
      })
      assert.isUndefined(refused.header('retry-after'))
    }
    ofAnotherLine.assertStatus(201)
    ofTheKeeper.assertStatus(201)
    await ownerWithdraws(tree, last.body().invitation.id)
    const again = await make(client, tree, { cookie })
    again.assertStatus(201)
  })

  test('test_the_guests_of_a_tree_hold_a_hundred_open_links_between_their_lines', async ({
    client,
    assert,
  }) => {
    const [tree, other] = [await servedTree(), await servedTree(syntheticTree({ seed: 2 }))]
    assert.equal(MAX_OPEN_GUEST_INVITATIONS_PER_TREE, 100)
    const [mine, ...others] = await roots(tree, 6)
    const [elsewhere] = await roots(other, 1)
    const cookie = linkCookieFor(tree, mine.id)
    await fill(tree, 50)
    // Five lines, none near its own fifty: 99 open links of guests.
    for (const [index, root] of others.entries()) {
      await fill(tree, index === 0 ? 19 : 20, guestsOf(root))
    }
    await fill(tree, 5, { ...guestsOf(others[0]), withdrawn_at: time.now })
    await fill(tree, 5, { ...guestsOf(others[0]), expires_at: time.now })
    await fill(tree, 20, { ...guestsOf(others[0]), passphrase_generation: 'an-older-one' })
    await fill(other, 20, guestsOf(elsewhere))

    const last = await make(client, tree, { cookie })
    const oneMore = await make(client, tree, { cookie })
    const ofTheKeeper = await make(client, tree)

    last.assertStatus(201)
    oneMore.assertStatus(409)
    oneMore.assertBody({
      code: 'E_GUEST_INVITATIONS_FULL',
      message: 'The guests of this tree have too many links open',
    })
    oneMore.assertHeader('cache-control', 'no-store')
    assert.isUndefined(oneMore.header('retry-after'))
    // The keeper is never told "full" for what guests made.
    ofTheKeeper.assertStatus(201)
    await ownerWithdraws(tree, last.body().invitation.id)
    const again = await make(client, tree, { cookie })
    again.assertStatus(201)
  })

  test('test_the_keeper_is_refused_by_nothing_that_guests_made', async ({ client }) => {
    const tree = await servedTree()
    const lines = await roots(tree, 2)
    // Every line at its fifty open links and its twenty of today, the tree at its hundred and over its thirty.
    for (const root of lines) {
      await fill(tree, 30, guestsOf(root))
      await fill(tree, 20, { ...guestsOf(root), created_at: time.now - 60_000 })
    }

    const ofAGuest = await make(client, tree, { cookie: linkCookieFor(tree, lines[0].id) })
    const ofTheKeeper = await make(client, tree)
    const another = await make(client, tree, { cookie: passphraseCookieFor(tree) })

    ofAGuest.assertStatus(429)
    ofTheKeeper.assertStatus(201)
    another.assertStatus(201)
  })

  test('test_a_link_that_an_older_version_made_gets_its_root_and_counts_for_its_line', async ({
    client,
    assert,
  }) => {
    // A rollback runs the version from before roots on this table: its rows have none.
    const tree = await servedTree()
    const [mine, theirs] = await roots(tree, 2)
    await fill(tree, 19, { parent_invitation_id: mine.id, created_at: time.now - 60_000 })
    const below = await TreeInvitation.query().where('parent_invitation_id', mine.id).firstOrFail()
    await fill(tree, 1, { parent_invitation_id: below.id, created_at: time.now - 60_000 })
    await fill(tree, 3, { parent_invitation_id: theirs.id })

    const oneMore = await make(client, tree, { cookie: linkCookieFor(tree, below.id) })

    oneMore.assertStatus(429)
    const rootsOf = async (parent: number) => {
      const rows = await TreeInvitation.query().where('parent_invitation_id', parent)
      return [...new Set(rows.map(({ rootInvitationId }) => rootInvitationId))]
    }
    assert.deepEqual(await rootsOf(mine.id), [mine.id])
    assert.deepEqual(await rootsOf(below.id), [mine.id])
    assert.deepEqual(await rootsOf(theirs.id), [theirs.id])
    assert.isNull(await rowField(mine, 'rootInvitationId'))
  })

  test('test_a_use_is_counted_only_while_the_link_lets_somebody_in: {$self}')
    .with(['used up', 'withdrawn', 'expired', 'of an older passphrase', 'of another tree'] as const)
    .run(async ({ assert }, what) => {
      // Asked straight to the registry: what it read a moment ago may have changed since.
      const [tree, other] = [await servedTree(), await TreeFactory.create()]
      const { invitation } = await inviteTo(tree, [], { usedCount: 7 })
      const invitations = await registry()
      const change = {
        'used up': { used_count: 50 },
        'withdrawn': { withdrawn_at: time.now },
        'expired': { expires_at: time.now },
        'of an older passphrase': { passphrase_generation: 'an-older-one' },
        'of another tree': { tree_id: other.id },
      }[what]
      await db.from('tree_invitations').where('id', invitation.id).update(change)
      const before = await db.from('tree_invitations').where('id', invitation.id).first()

      const counted = await invitations.countUse(invitation, tree)

      assert.isFalse(counted)
      assert.deepEqual(await db.from('tree_invitations').where('id', invitation.id).first(), before)
    })

  test('test_a_use_of_an_open_link_is_counted_once', async ({ assert }) => {
    const tree = await servedTree()
    const { invitation } = await inviteTo(tree, [], { usedCount: 49 })
    const invitations = await registry()

    assert.isTrue(await invitations.countUse(invitation, tree))
    assert.isFalse(await invitations.countUse(invitation, tree))

    assert.equal(await rowField(invitation, 'usedCount'), 50)
    assert.equal(await rowField(invitation, 'lastUsedAt'), time.now)
  })

  test('test_a_secret_is_looked_for_in_its_tree_and_under_its_passphrase_only', async ({
    assert,
  }) => {
    const [tree, other] = [await servedTree(), await TreeFactory.create()]
    const good = await inviteTo(tree)
    // Neither is withdrawn: a version from before invitations changes a passphrase and leaves them.
    const older = await inviteTo(tree, [], { passphraseGeneration: 'an-older-one' })
    const elsewhere = await inviteTo(other, [], { passphraseGeneration: tree.passphraseGeneration })
    const invitations = await registry()

    const found = await invitations.findBySecret(tree, good.secret)

    assert.equal(found?.id, good.invitation.id)
    assert.isNull(await invitations.findBySecret(tree, older.secret))
    assert.isNull(await invitations.findBySecret(tree, elsewhere.secret))
    assert.isNull(await invitations.findBySecret(other, good.secret))
    assert.isNull(await invitations.findBySecret(null, good.secret))
    assert.isNull(await invitations.findBySecret(tree, null))
  })

  test('test_a_session_goes_on_only_with_a_link_of_its_tree_and_of_its_passphrase: {$self}')
    .with(['of an older passphrase', 'of another tree'] as const)
    .run(async ({ client, assert }, what) => {
      const [tree, other] = [await servedTree(), await TreeFactory.create()]
      const good = await inviteTo(tree)
      // Neither is withdrawn, and the one of the other tree has this tree's token.
      const { invitation } =
        what === 'of an older passphrase'
          ? await inviteTo(tree, [], { passphraseGeneration: 'an-older-one' })
          : await inviteTo(other, [], { passphraseGeneration: tree.passphraseGeneration })
      const invitations = await registry()

      assert.isTrue(await invitations.keepsOpen(good.invitation.id, tree))
      assert.isFalse(await invitations.keepsOpen(invitation.id, tree))
      assert.isTrue(await reads(client, tree, linkCookieFor(tree, good.invitation.id)))
      assert.isFalse(await reads(client, tree, linkCookieFor(tree, invitation.id)))
    })

  test('test_the_registry_makes_no_link_for_a_maker_who_is_no_longer_inside: {$self}')
    .with(['a withdrawn link', 'a link of another tree', 'an older passphrase'] as const)
    .run(async ({ assert }, maker) => {
      // Asked straight to the registry: the door let the maker in a moment before.
      const [tree, other] = [await servedTree(), await TreeFactory.create()]
      const asItWasRead = await Tree.findOrFail(tree.id)
      const withdrawn = await inviteTo(tree, ['withdrawn'])
      const elsewhere = await inviteTo(other, [], {
        passphraseGeneration: tree.passphraseGeneration,
      })
      const invitations = await registry()
      const before = await TreeInvitation.all()
      if (maker === 'an older passphrase') {
        const trees = await app.container.make(TreeRegistry)
        await trees.changePassphrase(tree.slug, 'another long passphrase of the Glimworths')
      }
      const parentInvitationId = {
        'a withdrawn link': withdrawn.invitation.id,
        'a link of another tree': elsewhere.invitation.id,
        'an older passphrase': null,
      }[maker]

      const made = await invitations.make(asItWasRead, {
        deviceKey: FACTORY_DEVICE_KEY,
        parentInvitationId,
      })

      assert.deepEqual(made, { refused: 'locked' })
      assert.lengthOf(await TreeInvitation.all(), before.length)
    })

  test('test_a_rollback_reads_a_session_from_a_link_as_locked', async ({ client, assert }) => {
    // The version before invitations knows one kind of entry, and reads these cookies again
    // when a deployment goes back to it (`tests/support/previous_unlocked_trees.ts`).
    const tree = await servedTree()
    const { secret } = await inviteTo(tree)
    const key = { treeId: tree.id, generation: tree.passphraseGeneration }
    const previouslyUnlocked = (cookie: string) =>
      previousIsUnlocked(previousParseUnlockedTrees(decryptUnlocked(cookie)), key, time.now)

    const fromLink = cookieOf(await redeem(client, tree, secret))
    const unlocked = await client
      .post(url(tree.slug, 'unlock'))
      .json({ passphrase: FACTORY_PASSPHRASE })
    const withPassphrase = cookieOf(unlocked)

    assert.isTrue(await reads(client, tree, fromLink))
    assert.isFalse(previouslyUnlocked(fromLink))
    assert.deepEqual(previousParseUnlockedTrees(decryptUnlocked(fromLink)), [])
    // Whoever typed the passphrase stays inside under either version.
    assert.isTrue(await reads(client, tree, withPassphrase))
    assert.isTrue(previouslyUnlocked(withPassphrase))
  })

  test('test_a_browser_with_both_keeps_only_its_passphrases_through_a_rollback', async ({
    client,
    assert,
  }) => {
    const [tree, other] = [await servedTree(), await servedTree(syntheticTree({ seed: 2 }))]
    const { secret } = await inviteTo(tree)
    const unlocked = await client
      .post(url(other.slug, 'unlock'))
      .json({ passphrase: FACTORY_PASSPHRASE })

    const both = cookieOf(await redeem(client, tree, secret, cookieOf(unlocked)))

    assert.isTrue(await reads(client, tree, both))
    assert.isTrue(await reads(client, other, both))
    assert.deepEqual(
      previousParseUnlockedTrees(decryptUnlocked(both)).map(({ treeId }) => treeId),
      [other.id]
    )
  })

  test('test_an_entry_that_the_previous_version_would_take_for_the_passphrase_opens_nothing', async ({
    client,
    assert,
  }) => {
    const tree = await servedTree()
    const { invitation } = await inviteTo(tree)
    const entry = { generation: tree.passphraseGeneration, issuedAt: time.now }
    const cookieWith = (entries: unknown[]) => encryptCookieEntries(entries).split(';')[0]

    // A link named beside a `treeId`: nobody writes it, so nobody is let in with it.
    const mistaken = cookieWith([{ ...entry, treeId: tree.id, invitationId: invitation.id }])
    const written = cookieWith([{ ...entry, invitedTo: tree.id, invitationId: invitation.id }])

    assert.isTrue(await reads(client, tree, written))
    assert.isFalse(await reads(client, tree, mistaken))
    const summary = await client.get(url(tree.slug)).header('cookie', mistaken)
    summary.assertBodyContains({ unlocked: false })
    assert.notProperty(summary.body(), 'keeper')
  })

  test('test_a_device_lists_only_the_links_it_made_newest_first_and_no_secret', async ({
    client,
    assert,
  }) => {
    const [tree, other] = [await servedTree(), await servedTree(syntheticTree({ seed: 2 }))]
    const first = await makeOne(client, tree)
    time.now += HOUR
    const second = await makeOne(client, tree)
    await make(client, tree, { key: OTHER_DEVICE_KEY })
    await make(client, other)
    await redeem(client, tree, first.secret)
    time.now += HOUR
    await withdraw(client, tree, second.invitation.id, FACTORY_DEVICE_KEY)

    // Whichever way the device came in: the key says which ones are its own.
    const guest = await inviteTo(tree, [], {
      makerKeyHash: hashSecret('somebody-else-0123456789abc'),
    })
    const asGuest = cookieOf(await redeem(client, tree, guest.secret))
    for (const cookie of [unlockCookieFor(tree), asGuest]) {
      const response = await list(client, tree, FACTORY_DEVICE_KEY, cookie)

      response.assertStatus(200)
      response.assertHeader('cache-control', 'no-store')
      response.assertHeader('x-robots-tag', NO_INDEX)
      const { invitations } = response.body() as InvitationList
      assert.deepEqual(
        invitations.map(({ id, usedCount, state }) => ({ id, usedCount, state })),
        [
          { id: second.invitation.id, usedCount: 0, state: 'withdrawn' },
          { id: first.invitation.id, usedCount: 1, state: 'open' },
        ]
      )
      const [withdrawn, used] = invitations
      assert.equal(withdrawn.withdrawnAt, new Date(time.now).toISOString())
      assert.equal(used.lastUsedAt, new Date(time.now - HOUR).toISOString())
      const allowed: (keyof InvitationView)[] = [
        ...(['id', 'createdAt', 'expiresAt', 'usedCount'] as const),
        ...(['maxUses', 'lastUsedAt', 'withdrawnAt', 'state'] as const),
      ]
      for (const invitation of invitations) assert.sameMembers(Object.keys(invitation), allowed)
      for (const hidden of ['mr_in_', hashSecret(first.secret), hashSecret(FACTORY_DEVICE_KEY)]) {
        assert.notInclude(response.text(), hidden)
      }
    }
    const nothing = await list(client, tree, 'a-device-that-made-nothing-01')
    nothing.assertBody({ invitations: [] })
  })

  test('test_the_list_says_when_a_link_lets_nobody_else_in', async ({ client, assert }) => {
    const tree = await servedTree()
    await inviteTo(tree, ['usedUp'])
    await inviteTo(tree, ['expired'])
    await inviteTo(tree, ['withdrawn', 'expired'])
    await inviteTo(tree)

    const response = await list(client, tree, FACTORY_DEVICE_KEY)

    const { invitations } = response.body() as InvitationList
    assert.sameMembers(
      invitations.map(({ state }) => state),
      ['used_up', 'expired', 'withdrawn', 'open']
    )
  })

  test('test_a_link_that_expired_is_withdrawn_and_shuts_out_whoever_came_in_by_it', async ({
    client,
    assert,
  }) => {
    const tree = await servedTree()
    const { invitation, secret } = await makeOne(client, tree)
    const relative = cookieOf(await redeem(client, tree, secret))
    time.now += 31 * DAY
    // Its day came: it lets nobody else in, and whoever came in by it is still inside.
    const listed = await list(client, tree, FACTORY_DEVICE_KEY)
    listed.assertBodyContains({
      invitations: [{ id: invitation.id, state: 'expired', usedCount: 1 }],
    })
    assert.isTrue(await reads(client, tree, relative))

    const response = await withdraw(client, tree, invitation.id, FACTORY_DEVICE_KEY)

    response.assertStatus(204)
    assert.isFalse(await reads(client, tree, relative))
    const after = await list(client, tree, FACTORY_DEVICE_KEY)
    after.assertBodyContains({ invitations: [{ id: invitation.id, state: 'withdrawn' }] })
  })

  test('test_withdrawing_twice_is_the_same_as_once', async ({ client, assert }) => {
    const tree = await servedTree()
    const { invitation } = await inviteTo(tree)

    const first = await withdraw(client, tree, invitation.id, FACTORY_DEVICE_KEY)
    time.now += HOUR
    const second = await withdraw(client, tree, invitation.id, FACTORY_DEVICE_KEY)

    first.assertStatus(204)
    second.assertStatus(204)
    assert.equal(await rowField(invitation, 'withdrawnAt'), time.now - HOUR)
  })

  test('test_the_link_of_another_device_answers_as_if_it_did_not_exist: {$self}')
    .with([
      'made by another device',
      'of another tree',
      'no such number',
      'not a number',
      'a negative number',
      'a number with something after it',
    ] as const)
    .run(async ({ client, assert }, which) => {
      const [tree, other] = [await servedTree(), await servedTree(syntheticTree({ seed: 2 }))]
      const theirs = await inviteTo(tree, [], { makerKeyHash: hashSecret(OTHER_DEVICE_KEY) })
      // Same device, other tree: the address names the tree it is withdrawn from.
      const elsewhere = await inviteTo(other)
      const id = {
        'made by another device': theirs.invitation.id,
        'of another tree': elsewhere.invitation.id,
        'no such number': 999_999,
        'not a number': 'abc',
        'a negative number': -theirs.invitation.id,
        'a number with something after it': `${theirs.invitation.id}x`,
      }[which]

      const response = await withdraw(client, tree, id, FACTORY_DEVICE_KEY)

      response.assertStatus(404)
      response.assertBody({
        code: 'E_INVITATION_NOT_FOUND',
        message: 'There is no such invitation',
      })
      for (const { invitation } of [theirs, elsewhere]) {
        assert.isNull(await rowField(invitation, 'withdrawnAt'))
      }
    })
})
