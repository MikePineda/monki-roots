import { test } from '@japa/runner'
import type { ApiClient } from '@japa/api-client'
import app from '@adonisjs/core/services/app'
import ace from '@adonisjs/core/services/ace'
import db from '@adonisjs/lucid/services/db'
import { syntheticTree } from '@monkiroots/shared/testing'
import TreeConnections from '#commands/tree_connections'
import TreePolicy from '#commands/tree_policy'
import { FACTORY_PASSPHRASE, TreeFactory } from '#database/factories/tree_factory'
import type Tree from '#models/tree'
import { Clock } from '#services/clock'
import { TreeRegistry } from '#services/tree_registry'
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
} from '#tests/support/assistants'
import { TreeFiles } from '#tests/support/tree_files'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

test.group('Assistants: tokens', (group) => {
  const time = { now: 0 }
  let tree: Tree

  group.each.setup(async () => {
    time.now = Date.now()
    app.container.swap(Clock, () => ({ now: () => new Date(time.now) }))
    ace.ui.switchMode('raw')
    tree = await TreeFactory.merge({ assistantsAllowed: true }).create()
    return () => {
      app.container.restore(Clock)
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

  test('test_a_lost_answer_can_be_asked_for_again_within_a_minute_and_three_times', async ({
    assert,
    client,
  }) => {
    const connection = await connect(client, tree)
    time.now += MINUTE
    await answers(refresh(client, connection), 200)
    time.now += MINUTE - 1
    for (let n = 0; n < 3; n++) await answers(refresh(client, connection), 200)

    // Too often, but no thief: the connection goes on.
    await answers(refresh(client, connection), 400)
    assert.equal(await statusOf(client, connection.accessToken), 200)
  })

  test('test_a_refresh_token_replayed_later_ends_the_connection', async ({ assert, client }) => {
    const connection = await connect(client, tree)
    const { access_token: token } = await refresh(client, connection).then((response) =>
      response.body()
    )
    time.now += MINUTE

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
    const revoke = (token: string) => client.post('/api/oauth/revoke').form({ token })

    await answers(revoke('mr_rt_nothing'), 200)
    assert.equal(await statusOf(client, connection.accessToken), 200)
    await answers(revoke(connection.refreshToken), 200)
    assert.equal(await statusOf(client, connection.accessToken), 401)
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
