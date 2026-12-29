import { test } from '@japa/runner'
import type { ApiResponse } from '@japa/api-client'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { FACTORY_PASSPHRASE, TreeFactory } from '#database/factories/tree_factory'
import { RateLimiter } from '#domain/rate_limiter'
import { UnlockLimiter } from '#domain/unlock_limiter'
import { Clock } from '#services/clock'
import { AuthorizationService } from '#services/oauth/authorization_service'
import { GrantRegistry } from '#services/oauth/grant_registry'
import { OauthPruner } from '#services/oauth/oauth_pruner'
import env from '#start/env'
import {
  answers,
  approved,
  authorize,
  browserCookie,
  decide,
  exchange,
  KNOWN_CALLBACK,
  LOCAL_CALLBACK,
  ORIGIN,
  park,
  parkedIn,
  registerClient,
} from '#tests/support/assistants'
import { inviteTo, linkCookieFor } from '#tests/support/invitations'
import { rawGet } from '#tests/support/raw_http'

const MINUTE = 60_000

test.group('Assistants: asking for access', (group) => {
  const time = { now: Date.UTC(2026, 11, 24) }

  group.each.setup(() => {
    time.now = Date.UTC(2026, 11, 24)
    app.container.swap(Clock, () => ({ now: () => new Date(time.now) }))
    const limiter = new UnlockLimiter(() => time.now)
    app.container.swap(UnlockLimiter, () => limiter)
    return () => app.container.restoreAll([Clock, UnlockLimiter])
  })

  const openTree = () => TreeFactory.merge({ assistantsAllowed: true }).create()

  test('test_a_client_registers_without_a_secret', async ({ client }) => {
    const response = await client
      .post('/api/oauth/register')
      .json({ client_name: ' Quimbo chat ', redirect_uris: [KNOWN_CALLBACK] })

    response.assertStatus(201)
    response.assertHeader('cache-control', 'no-store')
    response.assertBodyContains({
      client_name: 'Quimbo chat',
      redirect_uris: [KNOWN_CALLBACK],
      token_endpoint_auth_method: 'none',
      scope: 'read',
    })
  })

  test('test_registering_refuses_{0}')
    .with([
      ['plain http', { redirect_uris: ['http://chat.example.com/back'] }, 'invalid_redirect_uri'],
      ['no address', { redirect_uris: [] }, 'invalid_redirect_uri'],
      ['a script', { redirect_uris: ['javascript:alert(1)'] }, 'invalid_redirect_uri'],
      [
        'a secret',
        { redirect_uris: [KNOWN_CALLBACK], token_endpoint_auth_method: 'client_secret_basic' },
        'invalid_client_metadata',
      ],
      [
        'other grants',
        { redirect_uris: [KNOWN_CALLBACK], grant_types: ['client_credentials'] },
        'invalid_client_metadata',
      ],
    ] as const)
    .run(async ({ client }, [, body, error]) => {
      const response = await client.post('/api/oauth/register').json(body)

      response.assertStatus(400)
      response.assertBodyContains({ error })
    })

  test('test_what_is_wrong_goes_back_to_a_known_client: {0}')
    .with([
      ['code_challenge', null, 'invalid_request'],
      ['code_challenge_method', 'plain', 'invalid_request'],
      ['response_type', 'token', 'unsupported_response_type'],
      ['resource', 'https://trees.example.com/mcp', 'invalid_target'],
    ] as const)
    .run(async ({ assert, client }, [name, value, error]) => {
      const clientId = await registerClient(client)

      const response = await authorize(client, { client_id: clientId, [name]: value })

      response.assertStatus(302)
      const target = new URL(response.header('location')!)
      assert.equal(target.origin + target.pathname, KNOWN_CALLBACK)
      assert.equal(target.searchParams.get('error'), error)
      assert.equal(target.searchParams.get('state'), 'fizz')
      assert.equal(target.searchParams.get('iss'), ORIGIN)
    })

  test('test_nobody_is_sent_to_an_address_that_was_not_registered', async ({ client }) => {
    const clientId = await registerClient(client)

    for (const [params, code] of [
      [{ client_id: 'mr_client_nobody' }, 'E_UNKNOWN_CLIENT'],
      [
        { client_id: clientId, redirect_uri: 'https://other.example.com/' },
        'E_UNKNOWN_REDIRECT_URI',
      ],
      [{ client_id: clientId, redirect_uri: `${KNOWN_CALLBACK}/` }, 'E_UNKNOWN_REDIRECT_URI'],
    ] as const) {
      const response = await authorize(client, params)
      response.assertStatus(400)
      response.assertBodyContains({ code })
    }
  })

  test('test_an_unknown_client_with_a_wrong_question_is_not_an_open_redirect', async ({
    assert,
    client,
  }) => {
    const redirectUri = 'https://quimbo.example.com/back'
    const clientId = await registerClient(client, { redirect_uris: [redirectUri] })
    const asked = { client_id: clientId, redirect_uri: redirectUri, code_challenge: null }

    const response = await authorize(client, asked).header('accept', 'text/html')

    response.assertStatus(400)
    assert.isUndefined(response.header('location'))
    assert.include(response.header('content-type'), 'text/html')
    assert.include(response.header('content-security-policy'), "default-src 'none'")
    assert.include(response.text(), 'No se puede conectar')
    assert.notInclude(response.text(), 'quimbo')
  })

  test('test_a_program_of_this_computer_may_use_any_port', async ({ client }) => {
    const clientId = await registerClient(client, { redirect_uris: [LOCAL_CALLBACK] })

    const same = { client_id: clientId, redirect_uri: 'http://127.0.0.1:9/callback' }
    const other = { client_id: clientId, redirect_uri: 'http://127.0.0.1:9/other' }

    await park(client, same)
    const refused = await authorize(client, other)
    refused.assertStatus(400)
  })

  test('test_who_asks_is_judged_by_where_the_answer_goes_and_not_by_the_name: {0}')
    .with([
      [KNOWN_CALLBACK, { trust: 'known', name: 'Claude', host: 'claude.ai' }],
      [LOCAL_CALLBACK, { trust: 'local', name: 'Claude for real', host: '127.0.0.1' }],
      [
        'https://quimbo.example.com/back',
        { trust: 'unknown', name: 'quimbo.example.com', host: 'quimbo.example.com' },
      ],
    ] as const)
    .run(async ({ client }, [redirectUri, who]) => {
      const clientId = await registerClient(client, {
        ...{ client_name: 'Claude for real', redirect_uris: [redirectUri] },
      })
      const requestId = await park(client, { client_id: clientId, redirect_uri: redirectUri })

      const response = await client
        .get(`/api/v1/oauth/requests/${requestId}`)
        .header('cookie', browserCookie(requestId))

      response.assertStatus(200)
      response.assertHeader('cache-control', 'no-store')
      response.assertBody({
        ...{ ...who, trees: [] },
        expiresAt: new Date(time.now + 15 * MINUTE).toISOString(),
      })
    })

  test('test_the_page_offers_the_unlocked_trees_that_take_assistants', async ({
    assert,
    client,
  }) => {
    const [open, refusing, locked] = [
      await openTree(),
      await TreeFactory.create(),
      await openTree(),
    ]
    const requestId = await park(client, { client_id: await registerClient(client) })

    const { body } = await rawGet(`/api/v1/oauth/requests/${requestId}`, {
      cookie: browserCookie(requestId, open, refusing),
    })

    assert.deepEqual(JSON.parse(body.toString()).trees, [{ slug: open.slug, name: open.name }])
    assert.notInclude(body.toString(), locked.slug)
  })

  test('test_a_wrong_tree_a_refusing_one_and_a_wrong_passphrase_read_the_same', async ({
    db: table,
    assert,
    client,
  }) => {
    const [open, refusing] = [await openTree(), await TreeFactory.create()]
    const requestId = await park(client, { client_id: await registerClient(client) })

    const read = []
    for (const body of [
      { tree: open.slug, passphrase: 'not the passphrase' },
      { tree: 'nowhere', passphrase: FACTORY_PASSPHRASE },
      { tree: refusing.slug, passphrase: FACTORY_PASSPHRASE },
      { tree: open.slug },
    ]) {
      const response = await decide(client, requestId, 'approve', body)
      read.push([response.status(), response.text()])
    }

    assert.equal(read[0][0], 404)
    for (const answer of read) assert.deepEqual(answer, read[0])
    await table.assertCount('oauth_grants', 0)
  })

  test('test_passphrases_tried_here_count_with_those_of_the_unlock_page', async ({
    assert,
    client,
  }) => {
    const tree = await openTree()
    const requestId = await park(client, { client_id: await registerClient(client) })
    const wrong = { tree: tree.slug, passphrase: 'not the passphrase' }
    for (let n = 0; n < 3; n++) await decide(client, requestId, 'approve', wrong)
    const unlock = () => client.post(`/api/v1/trees/${tree.slug}/unlock`).json(wrong)
    for (let n = 0; n < 2; n++) await answers(unlock(), 401)

    const response = await decide(client, requestId, 'approve', wrong)

    response.assertStatus(429)
    assert.equal(response.header('retry-after'), '60')
    await answers(unlock(), 429)
  })

  test('test_an_unlocked_tree_needs_no_passphrase_again', async ({ db: table, client }) => {
    const [tree, other] = [await openTree(), await openTree()]
    const requestId = await park(client, { client_id: await registerClient(client) })
    const approve = ({ slug }: { slug: string }) =>
      decide(client, requestId, 'approve', { tree: slug }, [tree])

    await answers(approve(other), 404)
    await answers(approve(tree), 200)

    await table.assertHas('oauth_grants', { tree_id: tree.id })
  })

  test('test_a_browser_that_came_in_with_a_link_has_to_type_the_passphrase', async ({
    db: table,
    assert,
    client,
  }) => {
    // A connection lasts longer than a link, so a link alone never makes one.
    const tree = await openTree()
    const { invitation } = await inviteTo(tree)
    const requestId = await park(client, { client_id: await registerClient(client) })
    const cookie = `${browserCookie(requestId)}; ${linkCookieFor(tree, invitation.id)}`
    const approve = (body: Record<string, unknown>) =>
      client.post(`/api/v1/oauth/requests/${requestId}/approve`).header('cookie', cookie).json(body)

    const page = await rawGet(`/api/v1/oauth/requests/${requestId}`, { cookie })
    const summary = await client.get(`/api/v1/trees/${tree.slug}`).header('cookie', cookie)
    const withTheLink = await approve({ tree: tree.slug })

    assert.deepEqual(JSON.parse(page.body.toString()).trees, [])
    assert.isTrue(summary.body().unlocked)
    assert.notProperty(summary.body(), 'connectorUrl')
    withTheLink.assertStatus(404)
    await table.assertCount('oauth_grants', 0)
    await answers(approve({ tree: tree.slug, passphrase: FACTORY_PASSPHRASE }), 200)
    await table.assertHas('oauth_grants', { tree_id: tree.id })
  })

  test('test_an_unlocked_tree_that_takes_no_assistants_is_not_connected', async ({
    db: table,
    client,
  }) => {
    const refusing = await TreeFactory.create()
    const requestId = await park(client, { client_id: await registerClient(client) })

    const response = await decide(client, requestId, 'approve', { tree: refusing.slug }, [refusing])

    response.assertStatus(404)
    await table.assertCount('oauth_grants', 0)
  })

  test('test_only_the_browser_that_was_asked_may_answer: {$self}')
    .with(['no browser', 'the browser of another question'] as const)
    .run(async ({ db: table, client }, whose) => {
      const tree = await openTree()
      const clientId = await registerClient(client)
      const requestId = await park(client, { client_id: clientId })
      const other = await park(client, { client_id: clientId })
      const cookie = whose === 'no browser' ? '' : browserCookie(other, tree)
      const address = `/api/v1/oauth/requests/${requestId}`
      const body = { tree: tree.slug, passphrase: FACTORY_PASSPHRASE }

      // Somebody was sent the address of a question that is not theirs.
      for (const request of [
        client.get(address),
        client.post(`${address}/approve`).json(body),
        client.post(`${address}/deny`).json({}),
      ]) {
        const response = await answers(request.header('cookie', cookie), 404)
        response.assertBodyContains({ code: 'E_REQUEST_NOT_FOUND' })
      }

      await table.assertCount('oauth_grants', 0)
      await answers(decide(client, requestId, 'approve', body), 200)
    })

  const cookiesOf = (response: ApiResponse) =>
    [response.header('set-cookie') ?? []].flat().map(String)

  test('test_two_questions_asked_at_once_can_both_be_answered', async ({ assert, client }) => {
    const tree = await openTree()
    const clientId = await registerClient(client)

    // Neither carries the cookie of the other.
    const asked = await Promise.all([1, 2].map(() => authorize(client, { client_id: clientId })))

    const jar = asked.map((response) => browserCookie(parkedIn(response))).join('; ')
    for (const response of asked) {
      const [cookie, ...others] = cookiesOf(response)
      assert.match(
        cookie,
        /^monkiroots_asking_[0-9a-f]{32}=.*; Max-Age=900; Path=\/;.*HttpOnly; SameSite=Lax/
      )
      assert.lengthOf(others, 0)
      const body = { tree: tree.slug, passphrase: FACTORY_PASSPHRASE }
      const answer = client.post(`/api/v1/oauth/requests/${parkedIn(response)}/approve`).json(body)
      await answers(answer.header('cookie', jar), 200)
    }
  })

  test('test_the_cookie_of_a_question_does_not_answer_another', async ({ client }) => {
    const clientId = await registerClient(client)
    const [mine, theirs] = [
      await park(client, { client_id: clientId }),
      await park(client, { client_id: clientId }),
    ]
    const [name] = browserCookie(theirs).split('=')
    const value = browserCookie(mine).slice(browserCookie(mine).indexOf('=') + 1)

    const show = client.get(`/api/v1/oauth/requests/${theirs}`)

    await answers(show.header('cookie', `${name}=${value}`), 404)
  })

  test('test_answering_a_question_takes_its_cookie_away: {$self}')
    .with(['approve', 'deny'] as const)
    .run(async ({ assert, client }, decision) => {
      const tree = await openTree()
      const clientId = await registerClient(client)
      const first = await park(client, { client_id: clientId })
      const second = await park(client, { client_id: clientId })
      const jar = `${browserCookie(first)}; ${browserCookie(second)}`
      const body = { tree: tree.slug, passphrase: FACTORY_PASSPHRASE }

      const response = await answers(
        client.post(`/api/v1/oauth/requests/${first}/${decision}`).header('cookie', jar).json(body),
        200
      )

      const [name] = browserCookie(first).split('=')
      const cookies = cookiesOf(response)
      assert.lengthOf(cookies, 1)
      assert.isTrue(cookies[0].startsWith(`${name}=; Max-Age=0; Path=/`), cookies[0])
      const show = client.get(`/api/v1/oauth/requests/${second}`)
      await answers(show.header('cookie', browserCookie(second)), 200)
    })

  test('test_a_browser_holds_ten_questions_and_the_oldest_goes_first', async ({
    assert,
    client,
  }) => {
    const clientId = await registerClient(client)
    const jar: string[] = []
    const ask = async () => {
      time.now += 1
      const response = await authorize(client, { client_id: clientId }).header(
        'cookie',
        // Whatever the order in which the browser sends them.
        jar.toReversed().join('; ')
      )
      jar.push(browserCookie(parkedIn(response)))
      return cookiesOf(response).slice(1)
    }
    for (let n = 0; n < 10; n++) assert.lengthOf(await ask(), 0)
    const [oldest] = jar[0].split('=')

    const gone = await ask()

    assert.lengthOf(gone, 1)
    assert.isTrue(gone[0].startsWith(`${oldest}=; Max-Age=0`), gone[0])
  })

  test('test_over_https_no_other_subdomain_can_set_the_cookie', async ({
    assert,
    client,
    cleanup,
  }) => {
    const address = env.get('APP_URL')
    env.set('APP_URL', 'https://trees.example.com')
    cleanup(() => env.set('APP_URL', address))
    const clientId = await registerClient(client)
    const asked = await authorize(client, { client_id: clientId, resource: null })
    const requestId = parkedIn(asked)

    assert.match(
      String([asked.header('set-cookie')].flat()[0]),
      /^__Host-monkiroots_asking_[0-9a-f]{32}=[^; ]+; Max-Age=900; Path=\/; HttpOnly; Secure; SameSite=Lax$/
    )
    const show = (sent: string) =>
      client.get(`/api/v1/oauth/requests/${requestId}`).header('cookie', sent)
    await answers(show(browserCookie(requestId)), 200)
    // The name without the prefix is one that a neighbour could set.
    await answers(show(browserCookie(requestId).replace('__Host-', '')), 404)
  })

  test('test_over_plain_http_the_cookie_does_not_ask_for_a_secure_address', async ({
    assert,
    client,
    cleanup,
  }) => {
    // As in production, where WebKit drops a `Secure` cookie over http, even from 127.0.0.1.
    const { cookie: defaults } = app.config.get<{ cookie: { secure: boolean } }>('app.http')
    defaults.secure = true
    cleanup(() => void (defaults.secure = false))
    const tree = await openTree()
    const clientId = await registerClient(client)

    const asked = await authorize(client, { client_id: clientId })
    const unlocked = await client
      .post(`/api/v1/trees/${tree.slug}/unlock`)
      .json({ passphrase: FACTORY_PASSPHRASE })

    // The test did change what the others get.
    assert.match(String([unlocked.header('set-cookie')].flat()[0]), /; Secure/)
    assert.match(
      String([asked.header('set-cookie')].flat()[0]),
      /^monkiroots_asking_[0-9a-f]{32}=[^; ]+; Max-Age=900; Path=\/; HttpOnly; SameSite=Lax$/
    )
  })

  test('test_two_decisions_at_once_have_one_winner: {$self}')
    .with(['decided_at', 'expires_at'] as const)
    .run(async ({ db: table, assert, client }, column) => {
      const tree = await openTree()
      const requestId = await park(client, { client_id: await registerClient(client) })
      // The other one gets there between the look and the decision.
      class Overtaken extends AuthorizationService {
        override async pending(...asked: Parameters<AuthorizationService['pending']>) {
          const request = await super.pending(...asked)
          await db.from('oauth_authorization_requests').update({ [column]: time.now })
          return request
        }
      }
      const grants = await app.container.make(GrantRegistry)
      const clock = await app.container.make(Clock)
      const service = new Overtaken(clock, grants, new OauthPruner(clock, grants))

      await assert.rejects(() => service.approve(requestId, tree), /no such request/)

      await table.assertCount('oauth_grants', 0)
    })

  test('test_a_tree_has_ten_connections_and_one_more_ends_the_oldest', async ({
    db: table,
    assert,
    client,
  }) => {
    const [tree, other] = [await openTree(), await openTree()]
    await approved(client, other)
    for (let n = 0; n < 10; n++) {
      time.now += 1
      await approved(client, tree)
    }
    await table.assertCount('oauth_grants', 11)
    const live = () =>
      db.from('oauth_grants').where('tree_id', tree.id).whereNull('revoked_at').orderBy('id')
    const ten = await live()
    assert.lengthOf(ten, 10)

    time.now += 1
    await approved(client, tree)

    assert.lengthOf(await live(), 10)
    await table.assertHas('oauth_grants', { id: ten[0].id, revoked_at: time.now })
    await table.assertHas('oauth_grants', { tree_id: other.id, revoked_at: null })
  })

  test('test_a_client_has_twenty_questions_waiting', async ({ assert, client }) => {
    const clientId = await registerClient(client)
    const first = await park(client, { client_id: clientId })
    const second = await park(client, { client_id: clientId })
    for (let n = 0; n < 18; n++) await park(client, { client_id: clientId })
    const statusOf = async (requestId: string) => {
      const request = client.get(`/api/v1/oauth/requests/${requestId}`)
      const response = await request.header('cookie', browserCookie(requestId))
      return response.status()
    }
    assert.equal(await statusOf(first), 200)

    await park(client, { client_id: clientId })

    assert.deepEqual([await statusOf(first), await statusOf(second)], [404, 200])
  })

  test('test_a_flood_of_registrations_forgets_the_oldest_but_nobody_in_the_middle', async ({
    db: table,
    client,
  }) => {
    const tree = await openTree()
    const { clientId: connected } = await approved(client, tree)
    const idle = await registerClient(client)
    const asking = await registerClient(client)
    const requestId = await park(client, { client_id: asking })
    const flood = Array.from({ length: 4999 }, (_, n) => ({
      ...{ client_id: `mr_client_${n}`, redirect_uris: '[]', created_at: time.now },
    }))
    for (let from = 0; from < flood.length; from += 200) {
      await db.table('oauth_clients').multiInsert(flood.slice(from, from + 200))
    }
    await table.assertHas('oauth_clients', { client_id: idle })

    const last = await registerClient(client)

    await table.assertMissing('oauth_clients', { client_id: idle })
    for (const kept of [connected, asking, 'mr_client_0', last]) {
      await table.assertHas('oauth_clients', { client_id: kept })
    }
    await answers(
      decide(client, requestId, 'approve', { tree: tree.slug, passphrase: FACTORY_PASSPHRASE }),
      200
    )
  })

  test('test_a_client_that_somebody_is_answering_is_not_pruned_for_its_age', async ({
    db: table,
    client,
  }) => {
    const clientId = await registerClient(client)
    time.now += 24 * 60 * MINUTE - 1
    await park(client, { client_id: clientId })
    time.now += 2

    await registerClient(client)

    await table.assertHas('oauth_clients', { client_id: clientId })
  })

  test('test_an_address_has_its_calls_per_minute: {0}')
    .with([
      ['consent', 120, 'GET', '/api/v1/oauth/requests/mr_rq_fizz'],
      ['token', 600, 'POST', '/api/oauth/token'],
      ['revoke', 600, 'POST', '/api/oauth/revoke'],
    ] as const)
    .run(async ({ assert, cleanup }, [, calls, method, path]) => {
      const limiter = new RateLimiter(() => 0)
      app.container.swap(RateLimiter, () => limiter)
      cleanup(() => app.container.restore(RateLimiter))
      const seen = new Set<number>()
      for (let n = 0; n < calls; n++) {
        const { status } = await rawGet(path, {}, method)
        seen.add(status)
      }

      const { status, headers } = await rawGet(path, {}, method)

      assert.notInclude([...seen], 429)
      assert.equal(status, 429)
      assert.equal(headers['retry-after'], '60')
    })

  test('test_a_question_is_answered_once', async ({ client }) => {
    const tree = await openTree()
    const { requestId } = await approved(client, tree)

    for (const decision of ['approve', 'deny'] as const) {
      const body = { tree: tree.slug, passphrase: FACTORY_PASSPHRASE }
      const response = await decide(client, requestId, decision, body)
      response.assertStatus(404)
      response.assertBodyContains({ code: 'E_REQUEST_NOT_FOUND' })
    }
  })

  test('test_denying_tells_the_client_and_opens_nothing', async ({ db: table, assert, client }) => {
    const requestId = await park(client, { client_id: await registerClient(client) })

    const response = await decide(client, requestId, 'deny')

    response.assertStatus(200)
    const target = new URL(response.body().redirectUrl)
    assert.equal(target.searchParams.get('error'), 'access_denied')
    assert.equal(target.searchParams.get('state'), 'fizz')
    await table.assertCount('oauth_grants', 0)
  })

  test('test_a_question_waits_for_a_quarter_of_an_hour', async ({ client }) => {
    const requestId = await park(client, { client_id: await registerClient(client) })
    time.now += 15 * MINUTE

    const response = await client
      .get(`/api/v1/oauth/requests/${requestId}`)
      .header('cookie', browserCookie(requestId))

    response.assertStatus(404)
    response.assertBodyContains({ code: 'E_REQUEST_NOT_FOUND' })
  })

  test('test_no_other_site_can_answer: {$self}')
    .with(['approve', 'deny'] as const)
    .run(async ({ db: table, client }, decision) => {
      const tree = await openTree()
      const requestId = await park(client, { client_id: await registerClient(client) })

      const response = await decide(client, requestId, decision, { tree: tree.slug }, [
        tree,
      ]).header('sec-fetch-site', 'cross-site')

      response.assertStatus(403)
      await table.assertHas('oauth_authorization_requests', { decided_at: null })
    })

  test('test_nothing_secret_is_stored', async ({ assert, client }) => {
    const tree = await openTree()
    const asked = await approved(client, tree)
    await exchange(client, asked)

    const rows = JSON.stringify([
      await db.from('oauth_authorization_requests'),
      await db.from('oauth_tokens'),
      await db.from('oauth_grants'),
    ])
    assert.notMatch(rows, /mr_(at|rt|ac|rq|br)_/)
    assert.notInclude(rows, asked.code)
  })

  test('test_what_nobody_can_use_any_more_is_pruned', async ({ db: table, client }) => {
    const forgotten = await registerClient(client)
    await park(client, { client_id: forgotten })
    time.now += 24 * 60 * MINUTE + 1

    const kept = await registerClient(client)

    await table.assertMissing('oauth_clients', { client_id: forgotten })
    await table.assertHas('oauth_clients', { client_id: kept })
    await table.assertCount('oauth_authorization_requests', 0)
  })
})
