import { test } from '@japa/runner'
import type { ApiClient, ApiResponse } from '@japa/api-client'
import app from '@adonisjs/core/services/app'
import { Secret } from '@adonisjs/core/helpers'
import ace from '@adonisjs/core/services/ace'
import db from '@adonisjs/lucid/services/db'
import { syntheticTree } from '@monkiroots/shared/testing'
import TreeConnections from '#commands/tree_connections'
import TreePolicy from '#commands/tree_policy'
import { FACTORY_PASSPHRASE, TreeFactory } from '#database/factories/tree_factory'
import { successorSecret } from '#domain/oauth/secrets'
import { RateLimiter } from '#domain/rate_limiter'
import type OauthGrant from '#models/oauth_grant'
import type Tree from '#models/tree'
import { Clock } from '#services/clock'
import { GrantRegistry } from '#services/oauth/grant_registry'
import { TreeRegistry } from '#services/tree_registry'
import env from '#start/env'
import {
  answers,
  approved,
  connect,
  exchange,
  LOCAL_CALLBACK,
  mcpPost,
  pkcePair,
  refresh,
  registerClient,
  tokenRequest,
} from '#tests/support/assistants'
import type { Connection } from '#tests/support/assistants'
import { TreeFiles } from '#tests/support/tree_files'

const SECOND = 1000
const MINUTE = 60 * SECOND
const DAY = 24 * 60 * MINUTE

type Pair = Pick<Connection, 'clientId' | 'accessToken' | 'refreshToken'>

/** The tokens of an answer, for the client that asked. */
const pairOf = (response: ApiResponse, { clientId }: Pick<Pair, 'clientId'>) => ({
  body: {
    clientId,
    accessToken: response.body().access_token as string,
    refreshToken: response.body().refresh_token as string,
  },
})
const thiefKnows = (refreshToken: string) => ({
  ...{ grant_type: 'refresh_token', refresh_token: refreshToken },
})

test.group('Assistants: tokens', (group) => {
  const time = { now: 0 }
  let tree: Tree

  group.each.setup(async () => {
    time.now = Date.now()
    app.container.swap(Clock, () => ({ now: () => new Date(time.now) }))
    // The limit of an address is not what this is about.
    app.container.swap(RateLimiter, () => new RateLimiter(() => 0))
    ace.ui.switchMode('raw')
    tree = await TreeFactory.merge({ assistantsAllowed: true }).create()
    return () => {
      app.container.restoreAll([Clock, RateLimiter])
      ace.ui.switchMode('normal')
    }
  })

  const statusOf = async (client: ApiClient, token: string) =>
    mcpPost(client, token).then((response) => response.status())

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

  test('test_a_code_gives_an_hour_of_access_and_sixty_days_of_refresh', async ({
    assert,
    client,
  }) => {
    const response = await exchange(client, await approved(client, tree))

    response.assertStatus(200)
    response.assertHeader('cache-control', 'no-store')
    assert.isUndefined(response.header('set-cookie'))
    assert.properties(response.body(), ['access_token', 'refresh_token'])
    response.assertBodyContains({ token_type: 'Bearer', expires_in: 3600, scope: 'read' })
    const { access_token: token } = response.body()
    time.now += 60 * MINUTE - 1
    assert.equal(await statusOf(client, token), 200)
    time.now += 1
    assert.equal(await statusOf(client, token), 401)
  })

  test('test_a_code_is_refused_with_{0}_and_is_still_good_for_its_owner')
    .with([
      ['another verifier', { code_verifier: pkcePair().verifier }, 'invalid_grant'],
      ['another address', { redirect_uri: LOCAL_CALLBACK }, 'invalid_grant'],
      ['another resource', { resource: 'https://trees.example.com/mcp' }, 'invalid_target'],
      ['no client', { client_id: 'mr_client_nobody' }, 'invalid_client'],
    ] as const)
    .run(async ({ client }, [, changes, error]) => {
      const asked = await approved(client, tree)

      const refused = await exchange(client, asked, { ...changes })

      refused.assertStatus(error === 'invalid_client' ? 401 : 400)
      refused.assertBodyContains({ error })
      await answers(exchange(client, asked), 200)
    })

  test('test_a_code_belongs_to_the_client_that_asked', async ({ client }) => {
    const asked = await approved(client, tree)

    const stolen = await exchange(client, { ...asked, clientId: await registerClient(client) })

    stolen.assertStatus(400)
    stolen.assertBodyContains({ error: 'invalid_grant' })
  })

  test('test_a_code_lives_five_minutes', async ({ client }) => {
    const asked = await approved(client, tree)
    time.now += 5 * MINUTE

    await answers(exchange(client, asked), 400)
  })

  test('test_a_code_used_twice_ends_the_connection', async ({ assert, client }) => {
    const connection = await connect(client, tree)

    await answers(exchange(client, connection), 400)

    assert.equal(await statusOf(client, connection.accessToken), 401)
    await answers(refresh(client, connection), 400)
  })

  test('test_refreshing_gives_a_new_pair', async ({ assert, client }) => {
    const connection = await connect(client, tree)

    const response = await refresh(client, connection)

    response.assertStatus(200)
    assert.notEqual(response.body().refresh_token, connection.refreshToken)
    assert.equal(await statusOf(client, response.body().access_token), 200)
  })

  test('test_an_access_token_does_not_refresh_and_a_refresh_token_does_not_open', async ({
    assert,
    client,
  }) => {
    const { clientId, accessToken, refreshToken } = await connect(client, tree)

    await answers(refresh(client, { clientId, refreshToken: accessToken }), 400)
    assert.equal(await statusOf(client, refreshToken), 401)
  })

  test('test_a_lost_answer_is_given_again_and_nothing_new_is_made', async ({
    db: table,
    assert,
    client,
  }) => {
    const connection = await connect(client, tree)
    time.now += MINUTE
    const first = await answers(refresh(client, connection), 200)
    time.now += 10 * SECOND - 1

    for (let n = 0; n < 5; n++) {
      const again = await answers(refresh(client, connection), 200)
      assert.deepEqual(again.body(), { ...first.body(), expires_in: 3600 - 10 })
    }

    // Two access tokens and the one refresh token that still works.
    await table.assertCount('oauth_tokens', 3)
    await table.assertCount('oauth_used_refresh_tokens', 1)
    assert.equal(await statusOf(client, first.body().access_token), 200)
  })

  test('test_a_retry_after_the_new_pair_refreshed_is_a_theft', async ({ assert, client }) => {
    const connection = await connect(client, tree)
    const { body } = pairOf(await answers(refresh(client, connection), 200), connection)
    const next = await answers(refresh(client, body), 200)

    // At once, but whoever used the new pair had the answer.
    await answers(refresh(client, connection), 400)

    assert.equal(await statusOf(client, next.body().access_token), 401)
  })

  test('test_a_thief_with_one_refresh_token_never_gets_a_life_of_their_own', async ({
    assert,
    client,
  }) => {
    const owner = await connect(client, tree)
    const first = pairOf(await answers(refresh(client, owner), 200), owner).body
    time.now += 5 * SECOND
    await answers(tokenRequest(client, thiefKnows(owner.refreshToken)), 400)
    const thief = pairOf(await answers(refresh(client, owner), 200), owner).body
    // The same pair and no second chain.
    assert.deepEqual(thief, first)

    time.now += 60 * MINUTE
    const second = pairOf(await answers(refresh(client, first), 200), owner).body
    time.now += 60 * MINUTE
    await answers(refresh(client, thief), 400)

    assert.equal(await statusOf(client, second.accessToken), 401)
    await answers(refresh(client, second), 400)
  })

  test('test_a_connection_lasts_a_year_however_much_it_is_used', async ({
    db: table,
    assert,
    client,
  }) => {
    let connection: Pair = await connect(client, tree)
    const start = time.now
    for (let days = 50; days <= 350; days += 50) {
      time.now = start + days * DAY
      connection = pairOf(await answers(refresh(client, connection), 200), connection).body
    }
    time.now = start + 365 * DAY - 10 * MINUTE
    const last = await answers(refresh(client, connection), 200)
    assert.equal(last.body().expires_in, 600)
    connection = pairOf(last, connection).body
    assert.equal(await statusOf(client, connection.accessToken), 200)
    time.now = start + 365 * DAY
    // Even if a token said that it lives longer.
    await db.from('oauth_tokens').update({ expires_at: time.now + DAY })

    assert.equal(await statusOf(client, connection.accessToken), 401)
    await answers(refresh(client, connection), 400)
    // The year alone did it.
    await table.assertHas('oauth_grants', { tree_id: tree.id, revoked_at: null })
    const { output } = await run(TreeConnections, tree.slug)
    assert.match(output, /ended/)
  })

  test('test_refreshing_is_for_the_client_of_the_token_and_for_this_server', async ({ client }) => {
    const connection = await connect(client, tree)
    const other = await registerClient(client)

    for (const [changes, error] of [
      [{ client_id: other }, 'invalid_grant'],
      [{ client_id: '' }, 'invalid_request'],
      [{ resource: 'https://trees.example.com/mcp' }, 'invalid_target'],
    ] as const) {
      const response = await answers(refresh(client, connection, { ...changes }), 400)
      response.assertBodyContains({ error })
    }

    await answers(refresh(client, connection), 200)
  })

  test('test_a_connection_that_ends_while_it_gets_tokens_gets_none: {$self}')
    .with(['code', 'refresh'] as const)
    .run(async ({ db: table, assert, client, cleanup }, kind) => {
      const asked = await approved(client, tree)
      const tokens = kind === 'refresh' ? await answers(exchange(client, asked), 200) : null
      const before = await db.from('oauth_tokens').select('id')
      // Revoked just after it was looked at.
      class Overtaken extends GrantRegistry {
        override async treeOf(grant: OauthGrant) {
          const found = await super.treeOf(grant)
          await this.revoke(grant.id)
          return found
        }
      }
      const clock = await app.container.make(Clock)
      app.container.swap(GrantRegistry, () => new Overtaken(clock))
      cleanup(() => app.container.restore(GrantRegistry))

      const request =
        tokens === null
          ? exchange(client, asked)
          : refresh(client, { ...asked, refreshToken: tokens.body().refresh_token })
      const response = await answers(request, 400)

      response.assertBodyContains({ error: 'invalid_grant' })
      // And those it had are gone with it.
      await table.assertCount('oauth_tokens', 0)
      assert.lengthOf(before, kind === 'refresh' ? 2 : 0)
    })

  test('test_a_code_opens_nothing_once_the_tree_takes_no_assistants', async ({
    db: table,
    client,
  }) => {
    const asked = await approved(client, tree)
    await db.from('trees').where('id', tree.id).update({ assistants_allowed: false })

    await answers(exchange(client, asked), 400)

    await table.assertCount('oauth_tokens', 0)
  })

  test('test_refreshing_prunes_what_is_over_and_never_what_tells_a_replay', async ({
    db: table,
    client,
  }) => {
    let connection: Pair = await connect(client, tree)
    for (let n = 0; n < 5; n++) {
      time.now += 61 * MINUTE
      connection = pairOf(await answers(refresh(client, connection), 200), connection).body
    }

    // The pair in use, and every refresh token that was used.
    await table.assertCount('oauth_tokens', 2)
    await table.assertCount('oauth_used_refresh_tokens', 5)
  })

  test('test_a_thief_who_refreshes_without_end_does_not_hide_the_theft', async ({
    assert,
    client,
  }) => {
    const owner = await connect(client, tree)
    let thief: Pair = owner
    // Slow enough for the limit of an hour.
    for (let n = 0; n < 200; n++) {
      thief = pairOf(await answers(refresh(client, thief), 200), owner).body
      time.now += 2 * MINUTE
    }
    assert.equal(await statusOf(client, thief.accessToken), 200)

    await answers(refresh(client, owner), 400)

    assert.equal(await statusOf(client, thief.accessToken), 401)
    await answers(refresh(client, thief), 400)
  })

  test('test_a_replay_is_told_however_long_after', async ({ assert, client }) => {
    const owner = await connect(client, tree)
    let thief = pairOf(await answers(refresh(client, owner), 200), owner).body
    time.now += 59 * DAY
    thief = pairOf(await answers(refresh(client, thief), 200), owner).body
    time.now += 2 * DAY
    thief = pairOf(await answers(refresh(client, thief), 200), owner).body
    // The first token would be over by now.
    await answers(refresh(client, owner), 400)

    assert.equal(await statusOf(client, thief.accessToken), 401)
  })

  test('test_a_connection_that_refreshes_more_than_{0}_ends')
    .with([
      ['sixty times in an hour', 60, 0],
      ['twenty thousand times', 20_000, 90 * MINUTE],
    ] as const)
    .run(async ({ db: table, assert, client }, [, most, age]) => {
      const connection = await connect(client, tree)
      const [{ id: grantId }] = await db.from('oauth_grants').select('id')
      const used = Array.from({ length: most - 1 }, (_, n) => ({
        ...{ token_hash: `old ${n}`, oauth_grant_id: grantId, used_at: time.now - age },
      }))
      for (let from = 0; from < used.length; from += 200) {
        await db.table('oauth_used_refresh_tokens').multiInsert(used.slice(from, from + 200))
      }
      const last = pairOf(await answers(refresh(client, connection), 200), connection).body
      assert.equal(await statusOf(client, last.accessToken), 200)

      const response = await answers(refresh(client, last), 400)

      response.assertBodyContains({ error: 'invalid_grant' })
      assert.equal(await statusOf(client, last.accessToken), 401)
      // The owner still sees it, also after the next cleaning, and a month later no more.
      time.now += 2 * 60 * MINUTE
      await connect(client, await TreeFactory.merge({ assistantsAllowed: true }).create())
      const { output } = await run(TreeConnections, tree.slug)
      assert.match(output, new RegExp(`${grantId}.*ended`))
      time.now += 31 * DAY
      await registerClient(client)
      await table.assertMissing('oauth_grants', { id: grantId })
    })

  test('test_a_connection_that_refreshes_too_much_ends_in_one_step', async ({
    assert,
    client,
    cleanup,
  }) => {
    let connection: Pair = await connect(client, tree)
    for (let n = 0; n < 60; n++) {
      connection = pairOf(await answers(refresh(client, connection), 200), connection).body
    }
    // The process ends before anything that comes after the transaction.
    class Crashing extends GrantRegistry {
      override async revoke(...[grantId, client_]: Parameters<GrantRegistry['revoke']>) {
        if (client_ === undefined) throw new Error('crashed')
        return super.revoke(grantId, client_)
      }
    }
    const clock = await app.container.make(Clock)
    app.container.swap(GrantRegistry, () => new Crashing(clock))
    cleanup(() => app.container.restore(GrantRegistry))
    await refresh(client, connection)

    assert.equal(await statusOf(client, connection.accessToken), 401)
  })

  test('test_a_connection_that_is_over_is_still_listed_for_a_month', async ({ assert, client }) => {
    await connect(client, tree)
    time.now += 365 * DAY
    await registerClient(client)

    const { output } = await run(TreeConnections, tree.slug)

    assert.match(output, /ended/)
  })

  test('test_time_ends_a_connection_like_any_other_way: {0}')
    .with([
      ['a year', 365 * DAY, 'a client registers'],
      ['sixty days without use', 60 * DAY, 'a client registers'],
      // Nobody else has to come by for the list to be right.
      ['sixty days without use', 60 * DAY, 'the owner looks'],
    ] as const)
    .run(async ({ db: table, assert, client }, [how, lifetime, touch]) => {
      const start = time.now
      let connection: Pair = await connect(client, tree)
      const [{ id }] = await db.from('oauth_grants').select('id')
      connection = pairOf(await answers(refresh(client, connection), 200), connection).body
      if (how === 'a year') {
        for (let days = 50; days < 365; days += 50) {
          time.now = start + days * DAY
          connection = pairOf(await answers(refresh(client, connection), 200), connection).body
        }
      }
      time.now = start + lifetime - 1
      await registerClient(client)
      await table.assertHas('oauth_grants', { id, revoked_at: null })

      time.now = start + lifetime + 1
      if (touch === 'a client registers') await registerClient(client)
      const { output } = await run(TreeConnections, tree.slug)

      assert.match(output, new RegExp(`${id}.*ended`))
      await table.assertHas('oauth_grants', { id, revoked_at: time.now })
      await table.assertCount('oauth_tokens', 0)
      await table.assertCount('oauth_used_refresh_tokens', 0)
      time.now += 30 * DAY
      await registerClient(client)
      await table.assertHas('oauth_grants', { id })
      time.now += 1
      await registerClient(client)
      await table.assertMissing('oauth_grants', { id })
    })

  test('test_ending_a_connection_deletes_its_tokens_and_no_others: {$self}')
    .with(['a replay', 'the client', 'the owner', 'all', 'a passphrase', 'one too many'] as const)
    .run(async ({ db: table, assert, client }, how) => {
      const other = await TreeFactory.merge({ assistantsAllowed: true }).create()
      const neighbour = await connect(client, other)
      await answers(refresh(client, neighbour), 200)
      const connection = await connect(client, tree)
      const [{ id }] = await db.from('oauth_grants').where('tree_id', tree.id).select('id')
      await answers(refresh(client, connection), 200)
      time.now += MINUTE

      if (how === 'a replay') await answers(refresh(client, connection), 400)
      else if (how === 'the client') {
        const form = { token: connection.refreshToken, client_id: connection.clientId }
        await answers(client.post('/api/oauth/revoke').form(form), 200)
      } else if (how === 'the owner') await run(TreeConnections, tree.slug, `--revoke=${id}`)
      else if (how === 'all') await run(TreeConnections, tree.slug, '--revoke=all')
      else if (how === 'a passphrase') {
        const registry = await app.container.make(TreeRegistry)
        await registry.changePassphrase(tree.slug, 'brisella hums at noon')
      } else {
        for (let n = 0; n < 10; n++) {
          time.now += 1
          await approved(client, tree)
        }
      }

      await table.assertMissing('oauth_tokens', { oauth_grant_id: id })
      await table.assertMissing('oauth_used_refresh_tokens', { oauth_grant_id: id })
      await table.assertMissing('oauth_grants', { id, revoked_at: null })
      await table.assertHas('oauth_grants', { id })
      assert.lengthOf(await db.from('oauth_tokens').whereNot('oauth_grant_id', id), 3)
      await table.assertCount('oauth_used_refresh_tokens', 1)
    })

  test('test_the_salt_goes_when_nobody_may_ask_again: {$self}')
    .with(['another client gets tokens', 'its own call', 'the owner looks'] as const)
    .run(async ({ assert, client }, touch) => {
      const connection = await connect(client, tree)
      const next = pairOf(await answers(refresh(client, connection), 200), connection).body
      const salts = () => db.from('oauth_used_refresh_tokens').whereNotNull('salt')
      const other = await TreeFactory.merge({ assistantsAllowed: true }).create()
      const act = () => {
        if (touch === 'the owner looks') return run(TreeConnections, tree.slug)
        return touch === 'its own call'
          ? statusOf(client, next.accessToken)
          : connect(client, other)
      }

      time.now += 10 * SECOND - 1
      await act()
      assert.lengthOf(await salts(), 1)
      await answers(refresh(client, connection), 200)
      // `last_used_at` is noted once a minute, and the salt goes with it.
      time.now += touch === 'its own call' ? MINUTE : 1
      await act()

      assert.lengthOf(await salts(), 0)
      await answers(refresh(client, next), 200)
    })

  test('test_an_hour_ago_does_not_count_for_the_hour', async ({ client }) => {
    let connection: Pair = await connect(client, tree)
    for (let n = 0; n < 60; n++) {
      connection = pairOf(await answers(refresh(client, connection), 200), connection).body
    }
    time.now += 60 * MINUTE

    await answers(refresh(client, connection), 200)
  })

  test('test_the_key_and_an_old_token_do_not_give_the_ones_after_it', async ({
    db: table,
    assert,
    client,
  }) => {
    const owner = await connect(client, tree)
    const other = await connect(client, tree)
    const first = pairOf(await answers(refresh(client, owner), 200), owner).body
    const salts = () => db.from('oauth_used_refresh_tokens').whereNotNull('salt').select('salt')
    const [{ salt }] = await salts()
    await answers(refresh(client, other), 200)
    const both = await salts()
    assert.lengthOf(new Set(both.map((row) => row.salt)), 2)
    const key = env.get('APP_KEY').release()
    assert.equal(successorSecret('refresh', owner.refreshToken, { key, salt }), first.refreshToken)
    for (const wrong of ['', both.find((row) => row.salt !== salt)!.salt]) {
      const guess = successorSecret('refresh', owner.refreshToken, { key, salt: wrong })
      assert.notEqual(guess, first.refreshToken)
    }

    await answers(refresh(client, first), 200)

    // The pair is in use, so nobody may ask for it again and its salt is gone.
    await table.assertMissing('oauth_used_refresh_tokens', { salt })
    assert.lengthOf(await salts(), 2)
  })

  test('test_a_retry_across_a_new_app_key_ends_the_connection', async ({
    assert,
    client,
    cleanup,
  }) => {
    const connection = await connect(client, tree)
    const next = pairOf(await answers(refresh(client, connection), 200), connection).body
    const [key, written] = [env.get('APP_KEY'), process.env.APP_KEY]
    env.set('APP_KEY', new Secret('another-key-of-thirty-two-letters'))
    cleanup(() => {
      env.set('APP_KEY', key)
      // `set` writes it there too, as `[redacted]`, and the commands under test inherit it.
      process.env.APP_KEY = written
    })
    // Only hashes are kept, so the tokens themselves do not notice.
    assert.equal(await statusOf(client, next.accessToken), 200)

    await answers(refresh(client, connection), 400)

    assert.equal(await statusOf(client, next.accessToken), 401)
  })

  test('test_a_refresh_token_replayed_later_ends_the_connection', async ({ assert, client }) => {
    const connection = await connect(client, tree)
    const { access_token: token } = await refresh(client, connection).then((response) =>
      response.body()
    )
    time.now += 10 * SECOND

    await answers(refresh(client, connection), 400)

    assert.equal(await statusOf(client, token), 401)
  })

  test('test_a_connection_that_is_not_used_ends_after_sixty_days', async ({ client }) => {
    const connection = await connect(client, tree)
    time.now += 60 * DAY

    await answers(refresh(client, connection), 400)
  })

  test('test_a_client_can_end_its_own_connection', async ({ assert, client }) => {
    const connection = await connect(client, tree)
    const revoke = (token: string, clientId = connection.clientId) =>
      client.post('/api/oauth/revoke').form({ token, client_id: clientId })

    await answers(revoke('mr_rt_nothing'), 200)
    // Another client learns nothing and ends nothing.
    await answers(revoke(connection.refreshToken, await registerClient(client)), 200)
    await answers(revoke(connection.refreshToken, ''), 400)
    assert.equal(await statusOf(client, connection.accessToken), 200)
    await answers(revoke(connection.refreshToken), 200)
    assert.equal(await statusOf(client, connection.accessToken), 401)
  })

  test('test_a_client_can_end_its_connection_with_a_token_it_already_used', async ({
    assert,
    client,
  }) => {
    const connection = await connect(client, tree)
    const next = pairOf(await answers(refresh(client, connection), 200), connection).body

    const form = { token: connection.refreshToken, client_id: connection.clientId }
    await answers(client.post('/api/oauth/revoke').form(form), 200)

    assert.equal(await statusOf(client, next.accessToken), 401)
  })

  test('test_a_retry_gets_nothing_once_the_tree_takes_no_assistants', async ({ client }) => {
    const connection = await connect(client, tree)
    await answers(refresh(client, connection), 200)
    await db.from('trees').where('id', tree.id).update({ assistants_allowed: false })

    await answers(refresh(client, connection), 400)
  })

  test('test_a_new_passphrase_ends_every_connection_of_that_tree_only', async ({
    assert,
    client,
  }) => {
    const other = await TreeFactory.merge({ assistantsAllowed: true }).create()
    const [connection, neighbour] = [await connect(client, tree), await connect(client, other)]
    const registry = await app.container.make(TreeRegistry)

    await registry.changePassphrase(tree.slug, 'brisella hums at noon')

    assert.equal(await statusOf(client, connection.accessToken), 401)
    await answers(refresh(client, connection), 400)
    assert.equal(await statusOf(client, neighbour.accessToken), 200)
  })

  test('test_a_connection_of_another_passphrase_opens_nothing_even_if_nobody_revoked_it', async ({
    assert,
    client,
  }) => {
    const connection = await connect(client, tree)
    await db.from('trees').where('id', tree.id).update({ passphrase_generation: 'fizz' })

    assert.equal(await statusOf(client, connection.accessToken), 401)
  })

  test('test_a_tree_that_stops_taking_assistants_ends_them_at_once_and_for_good', async ({
    assert,
    client,
  }) => {
    const connection = await connect(client, tree)

    const refused = await run(TreePolicy, tree.slug, '--assistants=refused')

    assert.include(refused.output, 'assistants: refused')
    assert.equal(await statusOf(client, connection.accessToken), 401)
    await answers(refresh(client, connection), 400)
    const allowed = await run(TreePolicy, tree.slug, '--assistants=allowed')
    assert.include(allowed.output, 'assistants: allowed, 0 connected')
    assert.equal(await statusOf(client, connection.accessToken), 401)
  })

  test('test_the_switch_of_the_tree_is_asked_on_every_call', async ({ assert, client }) => {
    const connection = await connect(client, tree)
    const set = (allowed: boolean) =>
      db.from('trees').where('id', tree.id).update({ assistants_allowed: allowed })

    await set(false)
    assert.equal(await statusOf(client, connection.accessToken), 401)
    await answers(refresh(client, connection), 400)
  })

  test('test_a_failed_change_lets_no_assistant_in', async ({ db: table, assert }) => {
    await run(TreePolicy, tree.slug, '--assistants=refused')

    const { exitCode } = await run(
      TreePolicy,
      ...[tree.slug, '--assistants=allowed', '--legend-cutoff=0']
    )

    assert.equal(exitCode, 1)
    await table.assertHas('trees', { id: tree.id, assistants_allowed: 0 })
    const unknown = await run(TreePolicy, tree.slug, '--assistants=perhaps')
    assert.equal(unknown.exitCode, 1)
  })

  test('test_the_owner_lists_and_ends_connections', async ({ assert, client }) => {
    const other = await TreeFactory.merge({ assistantsAllowed: true }).create()
    const known = await connect(client, tree)
    const local = await connect(client, tree, LOCAL_CALLBACK)
    const neighbour = await connect(client, other)
    const [first, second, foreign] = await db.from('oauth_grants').orderBy('id').select('id')

    const { output } = await run(TreeConnections, tree.slug)
    assert.match(output, new RegExp(`${first.id}.*Claude.*connected`))
    assert.match(output, new RegExp(`${second.id}.*a program on a computer.*connected`))
    assert.notMatch(output, /mr_|Quimbo/)

    // One of another tree is no connection of this one.
    const wrong = await run(TreeConnections, tree.slug, `--revoke=${foreign.id}`)
    assert.equal(wrong.exitCode, 1)
    assert.equal(await statusOf(client, neighbour.accessToken), 200)

    await run(TreeConnections, tree.slug, `--revoke=${first.id}`)
    assert.equal(await statusOf(client, known.accessToken), 401)
    assert.equal(await statusOf(client, local.accessToken), 200)

    await run(TreeConnections, tree.slug, '--revoke=all')
    assert.equal(await statusOf(client, local.accessToken), 401)
    assert.equal(await statusOf(client, neighbour.accessToken), 200)
  })

  test('test_the_summary_gives_the_connector_only_to_who_may_use_it', async ({
    assert,
    client,
    cleanup,
  }) => {
    const files = await TreeFiles.create()
    cleanup(() => files.remove())
    await files.import(tree, syntheticTree())
    const closed = await TreeFactory.create()
    const summary = async ({ slug }: Tree, passphrase?: string) => {
      const url = `/api/v1/trees/${slug}`
      const response = passphrase
        ? await client.post(`${url}/unlock`).json({ passphrase })
        : await client.get(url)
      return response.body()
    }

    assert.notProperty(await summary(tree), 'connectorUrl')
    assert.notProperty(await summary(closed, FACTORY_PASSPHRASE), 'connectorUrl')
    const { connectorUrl } = await summary(tree, FACTORY_PASSPHRASE)
    assert.equal(connectorUrl, 'http://127.0.0.1:3335/mcp')
  })
})
