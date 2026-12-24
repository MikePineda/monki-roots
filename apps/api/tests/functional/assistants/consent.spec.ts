import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { FACTORY_PASSPHRASE, TreeFactory } from '#database/factories/tree_factory'
import { UnlockLimiter } from '#domain/unlock_limiter'
import { Clock } from '#services/clock'
import {
  answers,
  approved,
  authorize,
  decide,
  exchange,
  KNOWN_CALLBACK,
  LOCAL_CALLBACK,
  ORIGIN,
  park,
  registerClient,
} from '#tests/support/assistants'
import { rawGet, unlockCookieFor } from '#tests/support/raw_http'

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

      const response = await client.get(`/api/v1/oauth/requests/${requestId}`)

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
      cookie: unlockCookieFor(open, refusing),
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
      decide(client, requestId, 'approve', { tree: slug }).header('cookie', unlockCookieFor(tree))

    await answers(approve(other), 404)
    await answers(approve(tree), 200)

    await table.assertHas('oauth_grants', { tree_id: tree.id })
  })

  test('test_an_unlocked_tree_that_takes_no_assistants_is_not_connected', async ({
    db: table,
    client,
  }) => {
    const refusing = await TreeFactory.create()
    const requestId = await park(client, { client_id: await registerClient(client) })

    const response = await decide(client, requestId, 'approve', { tree: refusing.slug }).header(
      'cookie',
      unlockCookieFor(refusing)
    )

    response.assertStatus(404)
    await table.assertCount('oauth_grants', 0)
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

    const response = await client.get(`/api/v1/oauth/requests/${requestId}`)

    response.assertStatus(404)
    response.assertBodyContains({ code: 'E_REQUEST_NOT_FOUND' })
  })

  test('test_no_other_site_can_answer: {$self}')
    .with(['approve', 'deny'] as const)
    .run(async ({ db: table, client }, decision) => {
      const tree = await openTree()
      const requestId = await park(client, { client_id: await registerClient(client) })

      const response = await decide(client, requestId, decision, { tree: tree.slug })
        .header('cookie', unlockCookieFor(tree))
        .header('sec-fetch-site', 'cross-site')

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
    assert.notMatch(rows, /mr_(at|rt|ac|rq)_/)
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
