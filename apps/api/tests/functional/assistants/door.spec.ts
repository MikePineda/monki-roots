import { request } from 'node:http'
import { setTimeout } from 'node:timers/promises'
import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { syntheticTree } from '@monkiroots/shared/testing'
import { TreeFactory } from '#database/factories/tree_factory'
import { RateLimiter } from '#domain/rate_limiter'
import { ExploredTrees } from '#mcp/explored_trees'
import { AnswerTimeLimit } from '#mcp/http/answer_time_limit'
import { CALLS_PER_MINUTE_PER_GRANT } from '#mcp/http/door'
import { MAX_RUNNING_PER_GRANT, MAX_WAITING_PER_GRANT, ToolSlots } from '#mcp/tool_slots'
import { TreeOpener } from '#mcp/tree_opener'
import { Clock } from '#services/clock'
import { GrantRegistry } from '#services/oauth/grant_registry'
import { OauthPruner } from '#services/oauth/oauth_pruner'
import { TokenService } from '#services/oauth/token_service'
import { TreePolicyChanger } from '#services/tree_policy_changer'
import env from '#start/env'
import {
  answers,
  connect,
  mcpPost,
  ORIGIN,
  RESOURCE_METADATA,
  toolCall,
  toolsList,
} from '#tests/support/assistants'
import { rawGet, unlockCookieFor } from '#tests/support/raw_http'
import { TreeFiles } from '#tests/support/tree_files'

const openTree = () => TreeFactory.merge({ assistantsAllowed: true }).create()

test.group('Assistants: the door', (group) => {
  group.each.setup(() => {
    const limiter = new RateLimiter(() => 0)
    app.container.swap(RateLimiter, () => limiter)
    return () => app.container.restore(RateLimiter)
  })

  test('test_without_a_token_it_says_where_to_get_one: {$self}')
    .with(['GET', 'POST', 'DELETE'])
    .run(async ({ assert }, method) => {
      const tree = await openTree()

      // A browser that unlocked the tree is nobody here.
      const { status, headers } = await rawGet('/mcp', { cookie: unlockCookieFor(tree) }, method)

      assert.equal(status, 401)
      assert.include(headers['www-authenticate'], 'Bearer')
      assert.include(headers['www-authenticate'], `resource_metadata="${RESOURCE_METADATA}"`)
      assert.equal(headers['cache-control'], 'no-store')
      assert.equal(headers['x-robots-tag'], 'noindex, nofollow')
    })

  test('test_a_token_nobody_gave_is_refused', async ({ assert, client }) => {
    const response = await mcpPost(client, 'mr_at_made-up')

    response.assertStatus(401)
    assert.include(response.header('www-authenticate'), 'error="invalid_token"')
  })

  test('test_there_is_no_stream_and_no_session: {$self}')
    .with(['GET', 'DELETE'])
    .run(async ({ assert, client }, method) => {
      const { accessToken } = await connect(client, await openTree())

      const { status } = await rawGet('/mcp', { authorization: `Bearer ${accessToken}` }, method)

      assert.equal(status, 405)
    })

  test('test_no_page_of_another_site_may_call', async ({ client }) => {
    const { accessToken } = await connect(client, await openTree())

    const foreign = mcpPost(client, accessToken).header('origin', 'https://other.example.com')
    await answers(foreign, 403)
    await answers(mcpPost(client, accessToken).header('origin', ORIGIN), 200)
  })

  test('test_a_batch_is_refused', async ({ client }) => {
    const { accessToken } = await connect(client, await openTree())

    const response = await mcpPost(client, accessToken, [toolsList, toolsList])

    response.assertStatus(400)
    response.assertBodyContains({ error: { code: -32600 } })
  })

  test('test_answers_are_json_and_never_a_stream', async ({ assert, client }) => {
    const { accessToken } = await connect(client, await openTree())

    const response = await mcpPost(client, accessToken)

    assert.include(response.header('content-type'), 'application/json')
    assert.isAbove(response.body().result.tools.length, 10)
    assert.isUndefined(response.header('mcp-session-id'))
  })

  test('test_a_large_body_is_not_read: {$self}')
    .with(['/mcp', '/api/oauth/register', '/api/oauth/token'])
    .run(async ({ client }, path) => {
      const response = await client.post(path).json({ fizz: 'x'.repeat(65 * 1024) })

      response.assertStatus(413)
    })

  test('test_one_connection_has_its_calls_per_minute', async ({ assert, client }) => {
    const tree = await openTree()
    const [busy, other] = [await connect(client, tree), await connect(client, tree)]
    for (let n = 0; n < CALLS_PER_MINUTE_PER_GRANT; n++) await mcpPost(client, busy.accessToken)

    const response = await mcpPost(client, busy.accessToken)

    response.assertStatus(429)
    assert.equal(response.header('retry-after'), '60')
    await answers(mcpPost(client, other.accessToken), 200)
  })

  test('test_what_it_does_not_serve_is_refused_at_once: {0} {1}')
    .with([
      ['subscriptions/listen', '2026-07-28'],
      ['subscriptions/listen', '2025-06-18'],
      ['resources/list', '2026-07-28'],
      ['logging/setLevel', '2025-06-18'],
      ['events/stream', '2026-07-28'],
    ] as const)
    .run(async ({ client }, [method, version]) => {
      const { accessToken } = await connect(client, await openTree())
      const params = {
        notifications: { toolsListChanged: true },
        _meta: {
          'io.modelcontextprotocol/protocolVersion': version,
          'io.modelcontextprotocol/clientInfo': { name: 'japa', version: '1.0.0' },
          'io.modelcontextprotocol/clientCapabilities': {},
        },
      }

      const response = await mcpPost(client, accessToken, {
        ...{ jsonrpc: '2.0', id: 'fizz', method, params },
      })
        .header('mcp-protocol-version', version)
        .header('mcp-method', method)

      response.assertStatus(200)
      response.assertBody({
        ...{ jsonrpc: '2.0', id: 'fizz', error: { code: -32601, message: 'Method not found' } },
      })
    })

  test('test_a_notification_nobody_needs_is_taken_and_forgotten', async ({ assert, client }) => {
    const { accessToken } = await connect(client, await openTree())

    for (const method of ['notifications/roots/list_changed', 'notifications/initialized']) {
      const response = await mcpPost(client, accessToken, { jsonrpc: '2.0', method })
      response.assertStatus(202)
      assert.equal(response.text(), '')
    }
  })

  test('test_an_answer_that_never_comes_is_ended', async ({ client, cleanup }) => {
    const { accessToken } = await connect(client, await openTree())
    const slots = new ToolSlots()
    app.container.swap(AnswerTimeLimit, () => new AnswerTimeLimit(50))
    app.container.swap(ToolSlots, () => slots)
    app.container.swap(TreeOpener, () => ({ open: () => new Promise(() => {}) }) as any)
    cleanup(() => app.container.restoreAll([AnswerTimeLimit, ToolSlots, TreeOpener]))

    const response = await mcpPost(client, accessToken, toolCall('get_tree_overview'))

    response.assertStatus(504)
    response.assertBodyContains({ error: { code: -32603 } })
  })

  test('test_the_calls_of_a_connection_go_through_its_slots', async ({
    assert,
    client,
    cleanup,
  }) => {
    const { accessToken } = await connect(client, await openTree())
    const { id: grantId } = await db.from('oauth_grants').orderBy('id', 'desc').first()
    const slots = new ToolSlots()
    app.container.swap(ToolSlots, () => slots)
    const freed = Promise.withResolvers<void>()
    cleanup(() => {
      freed.resolve()
      app.container.restore(ToolSlots)
    })
    const held = Array.from({ length: MAX_RUNNING_PER_GRANT + MAX_WAITING_PER_GRANT }, () =>
      slots.run(grantId, () => freed.promise)
    )

    const response = await mcpPost(client, accessToken, toolCall('get_tree_overview'))

    assert.isTrue(response.body().result.isError)
    assert.include(response.text(), 'Too many calls at once')
    freed.resolve()
    await Promise.all(held)
  })

  test('test_a_call_that_was_given_up_leaves_the_line_and_opens_nothing', async ({
    assert,
    client,
    cleanup,
  }) => {
    const { accessToken } = await connect(client, await openTree())
    const { id: grantId } = await db.from('oauth_grants').orderBy('id', 'desc').first()
    const slots = new ToolSlots()
    let opened = 0
    app.container.swap(AnswerTimeLimit, () => new AnswerTimeLimit(50))
    app.container.swap(ToolSlots, () => slots)
    app.container.swap(TreeOpener, () => ({ open: async () => void (opened += 1) }) as any)
    const freed = Promise.withResolvers<void>()
    cleanup(() => {
      freed.resolve()
      app.container.restoreAll([AnswerTimeLimit, ToolSlots, TreeOpener])
    })
    const held = Array.from({ length: MAX_RUNNING_PER_GRANT }, () =>
      slots.run(grantId, () => freed.promise)
    )

    const response = await mcpPost(client, accessToken, toolCall('get_tree_overview'))

    response.assertStatus(504)
    assert.equal(slots.waiting, 0)
    freed.resolve()
    await Promise.all(held)
    await setTimeout(10)
    assert.equal(opened, 0)
  })

  test('test_a_call_given_up_before_its_token_was_checked_opens_nothing', async ({
    assert,
    client,
    cleanup,
  }) => {
    const { accessToken } = await connect(client, await openTree())
    const [checking, hungUp, checked] = Array.from({ length: 3 }, () =>
      Promise.withResolvers<void>()
    )
    class Slow extends TokenService {
      override async authenticate(token: string) {
        checking.resolve()
        await hungUp.promise
        const access = await super.authenticate(token)
        checked.resolve()
        return access
      }
    }
    const parts = [Clock, GrantRegistry, OauthPruner] as const
    const [clock, grants, pruner] = await Promise.all([
      app.container.make(parts[0]),
      app.container.make(parts[1]),
      app.container.make(parts[2]),
    ])
    let opened = 0
    app.container.swap(TokenService, () => new Slow(clock, grants, pruner))
    app.container.swap(TreeOpener, () => ({ open: async () => void (opened += 1) }) as any)
    cleanup(() => {
      hungUp.resolve()
      app.container.restoreAll([TokenService, TreeOpener])
    })
    const target = { host: env.get('HOST'), port: env.get('PORT'), path: '/mcp', method: 'POST' }
    const headers = {
      ...{ 'authorization': `Bearer ${accessToken}`, 'content-type': 'application/json' },
      ...{ accept: 'application/json, text/event-stream' },
      'mcp-protocol-version': '2025-06-18',
    }
    const call = request({ ...target, headers }).on('error', () => {})
    call.end(JSON.stringify(toolCall('get_tree_overview')))
    await checking.promise

    call.destroy()
    // Until the server has seen it.
    await setTimeout(50)
    hungUp.resolve()
    await checked.promise
    await setTimeout(50)

    assert.equal(opened, 0)
  })

  test('test_a_call_given_up_while_its_tree_opened_works_nothing_out', async ({
    assert,
    client,
    cleanup,
  }) => {
    const { accessToken } = await connect(client, await openTree())
    const opening = Promise.withResolvers<void>()
    let isAsked = false
    const tree = {
      get explored() {
        isAsked = true
        throw new Error('asked')
      },
    }
    const slots = new ToolSlots()
    app.container.swap(AnswerTimeLimit, () => new AnswerTimeLimit(50))
    app.container.swap(ToolSlots, () => slots)
    const open = () => opening.promise.then(() => tree)
    app.container.swap(TreeOpener, () => ({ open }) as any)
    cleanup(() => {
      opening.resolve()
      app.container.restoreAll([AnswerTimeLimit, ToolSlots, TreeOpener])
    })

    await answers(mcpPost(client, accessToken, toolCall('get_tree_overview')), 504)
    opening.resolve()
    await setTimeout(20)

    assert.isFalse(isAsked)
    assert.equal(slots.running, 0)
  })

  test('test_a_call_that_waited_reads_what_is_true_when_its_turn_comes: {$self}')
    .with(['refused', 'hidden', 'another passphrase'] as const)
    .run(async ({ assert, client, cleanup }, change) => {
      const files = await TreeFiles.create()
      const data = syntheticTree({ livingGenerations: 2 })
      const trees = new ExploredTrees()
      const slots = new ToolSlots()
      app.container.swap(ExploredTrees, () => trees)
      app.container.swap(ToolSlots, () => slots)
      const freed = Promise.withResolvers<void>()
      cleanup(() => {
        freed.resolve()
        app.container.restoreAll([ExploredTrees, ToolSlots])
        return files.remove()
      })
      const tree = await TreeFactory.merge({
        ...{ assistantsAllowed: true, livingPolicy: 'full', rootPersonId: data.rootPersonId },
      }).create()
      await files.import(tree, data)
      const { accessToken } = await connect(client, tree)
      const { id: grantId } = await db.from('oauth_grants').orderBy('id', 'desc').first()
      const ask = () =>
        mcpPost(client, accessToken, toolCall('get_person', { person: data.rootPersonId }))
      const before = await ask()
      assert.isNotNull(before.body().result.structuredContent.person.name)
      const held = Array.from({ length: MAX_RUNNING_PER_GRANT }, () =>
        slots.run(grantId, () => freed.promise)
      )

      const waiting = ask().then((response) => response.body().result)
      let isAnswered = false
      void waiting.then(() => (isAnswered = true))
      while (slots.waiting === 0 && !isAnswered) await setTimeout(5)
      assert.isFalse(isAnswered, 'It did not wait')
      const changer = await app.container.make(TreePolicyChanger)
      if (change === 'refused') await changer.change(tree.slug, { assistantsAllowed: false })
      else if (change === 'hidden') await changer.change(tree.slug, { livingPolicy: 'hidden' })
      else {
        await db.from('trees').where('id', tree.id).update({ passphrase_generation: 'fizz' })
      }
      freed.resolve()
      const result = await waiting
      await Promise.all(held)

      if (change === 'hidden') {
        assert.isNull(result.structuredContent.person.name)
        assert.isNull(result.structuredContent.person.born)
      } else {
        assert.isTrue(result.isError)
        assert.include(result.content[0].text, 'This connection has ended')
        assert.isUndefined(result.structuredContent)
      }
    })

  test('test_an_empty_text_reaches_the_tool_as_it_was_sent', async ({ assert, client }) => {
    const { accessToken } = await connect(client, await openTree())

    const response = await mcpPost(client, accessToken, toolCall('search_people', { name: '' }))

    response.assertStatus(200)
    assert.include(response.text(), 'Too small')
  })

  test('test_turned_off_none_of_it_exists: {$self}')
    .with([
      'POST /mcp',
      'GET /mcp',
      'GET /.well-known/oauth-protected-resource/mcp',
      'GET /.well-known/oauth-authorization-server',
      'GET /api/oauth/authorize',
      'POST /api/oauth/register',
      'POST /api/oauth/token',
      'POST /api/oauth/revoke',
      'GET /api/v1/oauth/requests/mr_rq_fizz',
      'POST /api/v1/oauth/requests/mr_rq_fizz/approve',
    ])
    .run(async ({ assert, cleanup }, route) => {
      env.set('MCP_ENABLED', false)
      cleanup(() => env.set('MCP_ENABLED', true))
      const [method, path] = route.split(' ')

      const { status, body } = await rawGet(path, {}, method)

      assert.equal(status, 404)
      assert.equal(JSON.parse(body.toString()).code, 'E_ROUTE_NOT_FOUND')
    })
})
