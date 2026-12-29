import { test } from '@japa/runner'
import type { ApiClient } from '@japa/api-client'
import { brotliDecompressSync } from 'node:zlib'
import ace from '@adonisjs/core/services/ace'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { smallTree, syntheticTree } from '@monkiroots/shared/testing'
import TreePolicy from '#commands/tree_policy'
import TreeRename from '#commands/tree_rename'
import TreeRollback from '#commands/tree_rollback'
import { FACTORY_PASSPHRASE, TreeFactory } from '#database/factories/tree_factory'
import { RateLimiter } from '#domain/rate_limiter'
import { RedeemLimiter } from '#domain/redeem_limiter'
import { PARSER_VERSION } from '#domain/tree_import/parser_version'
import { UnlockLimiter } from '#domain/unlock_limiter'
import Snapshot from '#models/snapshot'
import Tree from '#models/tree'
import TreeImport from '#models/tree_import'
import { decompressJson, sha256Of } from '#services/payload_compression'
import { PlaceCorrectionStore } from '#services/place_correction_store'
import { PortraitLoader } from '#services/portrait_loader'
import { TreeImporter } from '#services/tree_importer'
import { TreeRenamer } from '#services/tree_renamer'
import {
  browserCookie,
  connect,
  decide,
  mcpPost,
  park,
  registerClient,
  toolCall,
} from '#tests/support/assistants'
import { DatabaseFolder } from '#tests/support/database_folder'
import { inviteTo, linkCookieFor, passphraseCookieFor } from '#tests/support/invitations'
import { PortraitFolder } from '#tests/support/portrait_folder'
import { rawGet } from '#tests/support/raw_http'
import { portraitPack } from '#tests/support/tar_archive'
import { TreeFiles } from '#tests/support/tree_files'
import {
  callRoute,
  outcomeOf,
  rowsBehindTheRoutesOf,
  TREE_ROUTES,
  treeRouteCall,
} from '#tests/support/tree_routes'
import type { TreeRouteName } from '#tests/support/tree_routes'
import { losslessWebp } from '#tests/support/webp_image'

const OLD = { slug: 'glimworth-fizzlemoor', name: 'The Glimworth Fizzlemoors' }
const NEW = { slug: 'our-tree', name: 'Our tree' }
const ROUTES = Object.keys(TREE_ROUTES) as TreeRouteName[]

test.group('Renaming a tree', (group) => {
  let files: TreeFiles
  let folder: PortraitFolder

  group.each.setup(async () => {
    ace.ui.switchMode('raw')
    // What fails here must not count against the tests that come after.
    const [unlocks, redeems] = [new UnlockLimiter(() => 0), new RedeemLimiter(() => 0)]
    const requests = new RateLimiter(() => 0)
    app.container.swap(UnlockLimiter, () => unlocks)
    app.container.swap(RedeemLimiter, () => redeems)
    app.container.swap(RateLimiter, () => requests)
    files = await TreeFiles.create()
    folder = await PortraitFolder.create()
    return async () => {
      ace.ui.switchMode('normal')
      app.container.restoreAll([UnlockLimiter, RedeemLimiter, RateLimiter])
      await files.remove()
      await folder.remove()
    }
  })

  async function run(command: any, argv: string[]) {
    ace.ui.logger.flushLogs()
    const instance: any = await ace.create(command, argv)
    await instance.exec()
    const output = ace.ui.logger
      .getLogs()
      .map(({ message }) => message)
      .join('\n')
    return { exitCode: instance.exitCode ?? 0, output }
  }

  async function rename(...flags: string[]) {
    const { exitCode, output } = await run(TreeRename, [OLD.slug, ...flags])
    if (exitCode !== 0) throw new Error(output)
    return output
  }

  /** One with a portrait, that takes assistants. */
  async function importedTree(): Promise<Tree> {
    const tree = await TreeFactory.merge({ ...OLD, assistantsAllowed: true }).create()
    await files.import(tree, syntheticTree())
    const loader = await app.container.make(PortraitLoader)
    const pack = await files.write(portraitPack({ S000100: losslessWebp() }), '.tar')
    await loader.load(tree.slug, pack)
    return tree
  }

  const at = (slug: string, action = '') => `/api/v1/trees/${slug}${action && `/${action}`}`

  async function servedName(slug: string, cookie: string): Promise<string> {
    const { body } = await rawGet(at(slug, 'snapshot'), { cookie, 'accept-encoding': 'br' })
    return JSON.parse(brotliDecompressSync(body).toString()).treeName
  }

  async function overview(client: ApiClient, token: string) {
    const response = await mcpPost(client, token, toolCall('get_tree_overview'))
    response.assertStatus(200)
    return response.text()
  }

  /** Every row there is of a tree, without the bytes that a new name rewrites. */
  async function rowsOf({ id }: Tree) {
    const tables = {
      imports: ['id', 'file_sha256', 'parser_version', 'stats_json', 'created_at'],
      snapshots: ['id', 'import_id', 'version', 'living_policy', 'person_count', 'created_at'],
      portraits: ['*'],
      place_corrections: ['*'],
      oauth_grants: ['*'],
      tree_invitations: ['*'],
      tree_visitors: ['*'],
      tree_feedback: ['*'],
    }
    const {
      slug,
      name,
      updated_at: updatedAt,
      ...tree
    } = await db.from('trees').where({ id }).first()
    const rows: Record<string, unknown> = { tree }
    for (const [table, columns] of Object.entries(tables)) {
      rows[table] = await db.from(table).where('tree_id', id).orderBy('id').select(columns)
    }
    return rows
  }

  test('test_a_renamed_tree_keeps_everything_that_belongs_to_it', async ({ assert, client }) => {
    const tree = await importedTree()
    await rowsBehindTheRoutesOf(tree)
    await connect(client, tree)
    const store = await app.container.make(PlaceCorrectionStore)
    const correction = { place: 'Fizz', standard: null, centuries: 'all', country: 'GE' } as const
    await db.transaction((trx) => store.replace(trx, tree.id, [correction], new Date()))
    const before = await rowsOf(tree)

    await rename(`--slug=${NEW.slug}`, `--name=${NEW.name}`)

    await tree.refresh()
    assert.deepInclude(tree, NEW)
    assert.deepEqual(await rowsOf(tree), before)
    for (const [table, rows] of Object.entries(before)) assert.isNotEmpty(rows, table)
  })

  test('test_a_browser_that_was_inside_is_inside_at_the_new_address_only', async ({
    assert,
    client,
  }) => {
    const tree = await importedTree()
    const { invitation } = await inviteTo(tree)
    const cookies = [passphraseCookieFor(tree), linkCookieFor(tree, invitation.id)]
    for (const cookie of cookies) assert.equal(await servedName(OLD.slug, cookie), OLD.name)

    await rename(`--slug=${NEW.slug}`)

    for (const [index, cookie] of cookies.entries()) {
      const there = await client.get(at(NEW.slug)).header('cookie', cookie)
      const isKeeper = index === 0
      there.assertBodyContains({ slug: NEW.slug, name: OLD.name, unlocked: true })
      assert.equal(there.body().keeper ?? false, isKeeper)
      const image = await rawGet(at(NEW.slug, 'portraits/S000100'), { cookie })
      assert.equal(image.status, 200)
      const gone = await client.get(at(OLD.slug)).header('cookie', cookie)
      gone.assertStatus(404)
    }
  })

  test('test_the_old_address_answers_as_a_tree_that_never_existed: {$self}')
    .with(ROUTES)
    .run(async ({ assert, client }, name) => {
      const tree = await importedTree()
      const rows = await rowsBehindTheRoutesOf(tree)
      const cookie = passphraseCookieFor(tree)
      await rename(`--slug=${NEW.slug}`)

      const ask = async (slug: string) => {
        const response = await callRoute(client, treeRouteCall(name, slug, rows), cookie)
        const { date, 'x-request-id': id, ...headers } = response.headers()
        return { status: response.status(), headers, body: response.text() }
      }

      assert.deepEqual(await ask(OLD.slug), await ask('never-there'))
    })

  test('test_nothing_of_a_renamed_tree_opens_the_one_that_takes_its_old_address', async ({
    assert,
    client,
  }) => {
    const tree = await importedTree()
    const { invitation, secret } = await inviteTo(tree)
    const { accessToken } = await connect(client, tree)
    const etags = await rawGet(at(OLD.slug, 'snapshot'), { cookie: passphraseCookieFor(tree) })
    await rename(`--slug=${NEW.slug}`, `--name=${NEW.name}`)
    const other = await TreeFactory.merge({
      ...{ slug: OLD.slug, name: 'The Quimbos', rootPersonId: 'me', assistantsAllowed: true },
    }).create()
    await files.import(other, smallTree({ me: {} }))
    const rows = await rowsBehindTheRoutesOf(other)

    for (const cookie of [passphraseCookieFor(tree), linkCookieFor(tree, invitation.id)]) {
      for (const name of ROUTES.filter((route) => TREE_ROUTES[route] !== 'anybody')) {
        const response = await callRoute(client, treeRouteCall(name, OLD.slug, rows), cookie)
        assert.equal(outcomeOf(response), '404 E_TREE_NOT_FOUND', name)
      }
      const summary = await client.get(at(OLD.slug)).header('cookie', cookie)
      summary.assertBodyContains({ name: 'The Quimbos', unlocked: false })
    }
    const redeemed = await client.post(at(OLD.slug, 'invitations/redeem')).json({ secret })
    assert.equal(outcomeOf(redeemed), '404 E_INVITATION_NOT_FOUND')
    assert.isUndefined(redeemed.header('set-cookie'))

    const told = await overview(client, accessToken)
    assert.include(told, NEW.name)
    assert.include(told, `/t/${NEW.slug}/`)
    assert.notInclude(told, 'Quimbos')
    assert.notInclude(told, OLD.slug)

    // Whoever is inside the other tree gets it whole, whatever copy they kept of the first.
    const fresh = await rawGet(at(OLD.slug, 'snapshot'), {
      'cookie': passphraseCookieFor(other),
      'if-none-match': etags.headers.etag!,
    })
    assert.equal(fresh.status, 200)
  })

  test('test_a_link_keeps_its_secret_and_opens_the_new_address', async ({ client }) => {
    const tree = await importedTree()
    const { secret } = await inviteTo(tree)
    await rename(`--slug=${NEW.slug}`)

    const old = await client.post(at(OLD.slug, 'invitations/redeem')).json({ secret })
    old.assertStatus(404)
    const redeemed = await client.post(at(NEW.slug, 'invitations/redeem')).json({ secret })

    redeemed.assertStatus(200)
    redeemed.assertBodyContains({ slug: NEW.slug, unlocked: true })
  })

  test('test_an_assistant_stays_connected_and_is_told_the_new_address_at_once', async ({
    assert,
    client,
  }) => {
    const { accessToken } = await connect(client, await importedTree())
    const before = await overview(client, accessToken)
    assert.include(before, `/t/${OLD.slug}/`)

    await rename(`--slug=${NEW.slug}`, `--name=${NEW.name}`)

    const after = await overview(client, accessToken)
    assert.include(after, `/t/${NEW.slug}/`)
    assert.include(after, NEW.name)
    assert.notInclude(after, OLD.slug)
    assert.notInclude(after, OLD.name)
  })

  test('test_a_consent_page_that_was_open_connects_nothing_by_the_old_address', async ({
    client,
  }) => {
    const tree = await importedTree()
    const requestId = await park(client, { client_id: await registerClient(client) })
    await rename(`--slug=${NEW.slug}`)

    const old = { tree: OLD.slug, passphrase: FACTORY_PASSPHRASE }
    const refused = await decide(client, requestId, 'approve', old, [tree])
    refused.assertStatus(404)
    const shown = await client
      .get(`/api/v1/oauth/requests/${requestId}`)
      .header('cookie', browserCookie(requestId, tree))
    shown.assertBodyContains({ trees: [{ slug: NEW.slug }] })
  })

  test('test_a_new_name_is_in_what_is_served_and_an_old_copy_is_not_current', async ({
    assert,
    client,
  }) => {
    const tree = await importedTree()
    const cookie = passphraseCookieFor(tree)
    const url = at(OLD.slug, 'snapshot')
    const before = await rawGet(url, { cookie })

    await rename(`--name= ${NEW.name} `)

    const again = await rawGet(url, { cookie, 'if-none-match': before.headers.etag! })
    assert.equal(again.status, 200)
    assert.deepEqual(JSON.parse(again.body.toString()), {
      ...JSON.parse(before.body.toString()),
      treeName: NEW.name,
    })
    const summary = await client.get(at(OLD.slug)).header('cookie', cookie)
    summary.assertBodyContains({ slug: OLD.slug, name: NEW.name, snapshotVersion: 1 })
    const stored = await Snapshot.findOrFail(tree.currentSnapshotId)
    assert.equal(stored.payloadSha256, sha256Of(stored.payloadBr))
    const raw = brotliDecompressSync(stored.payloadBr)
    assert.equal(stored.rawBytes, raw.length)
  })

  test('test_a_new_address_alone_leaves_the_copies_of_the_devices_current', async ({ assert }) => {
    const tree = await importedTree()
    const cookie = passphraseCookieFor(tree)
    const { headers } = await rawGet(at(OLD.slug, 'snapshot'), { cookie })

    await rename(`--slug=${NEW.slug}`)

    const again = await rawGet(at(NEW.slug, 'snapshot'), {
      cookie,
      'if-none-match': headers.etag!,
    })
    assert.equal(again.status, 304)
  })

  test('test_the_old_name_comes_back_neither_with_a_rollback_nor_with_a_new_policy', async ({
    assert,
  }) => {
    const tree = await importedTree()
    const cookie = passphraseCookieFor(tree)
    await run(TreePolicy, [OLD.slug, '--living=hidden'])
    await run(TreePolicy, [OLD.slug, '--living=name_only'])
    await run(TreePolicy, [OLD.slug, '--living=hidden'])

    await rename(`--name=${NEW.name}`)

    for (const { payloadBr } of await Snapshot.query().where('tree_id', tree.id)) {
      assert.propertyVal(await decompressJson(payloadBr), 'treeName', NEW.name)
    }
    for (const { sourcePayload } of await TreeImport.query().where('tree_id', tree.id)) {
      assert.propertyVal(await decompressJson(sourcePayload), 'treeName', NEW.name)
    }
    const rollback = await run(TreeRollback, [OLD.slug])
    assert.equal(rollback.exitCode, 0)
    assert.equal(await servedName(OLD.slug, cookie), NEW.name)
    const policy = await run(TreePolicy, [OLD.slug, '--living=full'])
    assert.equal(policy.exitCode, 0)
    assert.equal(await servedName(OLD.slug, cookie), NEW.name)
  })

  test('test_a_tree_that_an_older_version_read_is_renamed_too', async ({ assert }) => {
    const tree = await importedTree()
    await TreeImport.query().update({ parser_version: PARSER_VERSION - 1 })

    await rename(`--name=${NEW.name}`)

    assert.equal(await servedName(OLD.slug, passphraseCookieFor(tree)), NEW.name)
  })

  test('test_a_new_name_leaves_the_other_trees_alone', async ({ assert }) => {
    const other = await TreeFactory.create()
    await files.import(other, syntheticTree())
    const stored = async () => {
      const { payloadBr } = await Snapshot.findOrFail(other.currentSnapshotId)
      return sha256Of(payloadBr)
    }
    const before = await stored()
    await importedTree()

    await rename(`--name=${NEW.name}`)

    assert.equal(await stored(), before)
  })

  test('test_an_empty_tree_is_renamed', async ({ assert }) => {
    const tree = await TreeFactory.merge(OLD).create()

    await rename(`--slug=${NEW.slug}`, `--name=${NEW.name}`)

    assert.deepInclude(await tree.refresh(), NEW)
  })

  test('test_a_rename_refuses_{code}: {argv}')
    .with([
      { code: 'E_INVALID_RENAME_OPTIONS', argv: [OLD.slug] },
      { code: 'E_UNKNOWN_TREE', argv: ['nobody', '--slug=our-tree'] },
      { code: 'E_INVALID_SLUG', argv: [OLD.slug, '--slug=Not A Slug', '--name=G'] },
      { code: 'E_INVALID_SLUG', argv: [OLD.slug, '--slug=ab', '--name=G'] },
      { code: 'E_TREE_EXISTS', argv: [OLD.slug, '--slug=taken', '--name=G'] },
      { code: 'E_INVALID_TREE_NAME', argv: [OLD.slug, '--slug=our-tree', '--name= '] },
      {
        code: 'E_INVALID_TREE_NAME',
        argv: [OLD.slug, '--slug=our-tree', `--name=${'g'.repeat(121)}`],
      },
    ])
    .run(async ({ assert }, { code, argv }) => {
      const tree = await importedTree()
      await TreeFactory.merge({ slug: 'taken' }).create()
      const before = await Tree.query().orderBy('id')
      const { payloadSha256 } = await Snapshot.findOrFail(tree.currentSnapshotId)

      const { exitCode, output } = await run(TreeRename, argv)

      assert.equal(exitCode, 1)
      assert.include(output, code)
      const after = await Tree.query().orderBy('id')
      assert.deepEqual(
        after.map((row) => row.$attributes),
        before.map((row) => row.$attributes)
      )
      const stored = await Snapshot.findOrFail(tree.currentSnapshotId)
      assert.equal(stored.payloadSha256, payloadSha256)
    })

  test('test_an_import_that_began_under_the_old_name_is_not_served', async ({ assert }) => {
    const tree = await importedTree()
    const importer = await app.container.make(TreeImporter)
    const store = await app.container.make(PlaceCorrectionStore)
    // Read under the old name, and the tree gets the new one before it is written.
    Object.assign((importer as any).placeCorrections, {
      of: async (treeId: number) => {
        await rename(`--name=${NEW.name}`)
        return store.of(treeId)
      },
    })
    const path = await files.export(syntheticTree({ personCount: 400 }))

    await assert.rejects(() => importer.import(OLD.slug, path), /changed meanwhile/)

    assert.equal(await servedName(OLD.slug, passphraseCookieFor(tree)), NEW.name)
  })

  test('test_a_name_is_not_saved_over_a_version_that_came_meanwhile: {$self}')
    .with(['served', 'rolled back'])
    .run(async ({ assert }, how) => {
      const tree = await importedTree()
      const renamer = await app.container.make(TreeRenamer)
      const rewrite = (renamer as any).rewritten.bind(renamer)
      const [snapshotBefore, policyBefore] = [tree.currentSnapshotId, tree.livingPolicy]
      Object.assign(renamer, {
        rewritten: async (...args: unknown[]) => {
          const bodies = await rewrite(...args)
          await run(TreePolicy, [OLD.slug, '--living=hidden'])
          // The tree says what it said, so nothing but the new version tells.
          if (how === 'rolled back') {
            await db
              .from('trees')
              .where('id', tree.id)
              .update({ current_snapshot_id: snapshotBefore, living_policy: policyBefore })
          }
          return bodies
        },
      })

      await assert.rejects(
        () => renamer.rename(OLD.slug, { name: NEW.name, slug: NEW.slug }),
        /changed meanwhile/
      )
      assert.deepInclude(await tree.refresh(), OLD)
    })

  test('test_the_command_says_what_happens_to_devices_links_and_assistants', async ({ assert }) => {
    await importedTree()

    const output = await rename(`--slug=${NEW.slug}`, `--name=${NEW.name}`)

    assert.include(output, `/t/${NEW.slug}`)
    assert.match(output, /old address .*never existed/)
    assert.match(output, /inside .*new address/)
    assert.match(output, /links? .*old address/i)
    assert.match(output, /assistants stay connected/i)
    assert.notInclude(output, OLD.name)
  })

  test('test_a_new_name_alone_says_nothing_about_addresses', async ({ assert }) => {
    await importedTree()

    assert.notInclude(await rename(`--name=${NEW.name}`), 'address')
  })

  test('test_it_runs_as_a_process_of_its_own_on_a_database_in_use', ({ assert, cleanup }) => {
    const database = new DatabaseFolder()
    cleanup(() => database.remove())
    database.addTree(OLD.slug)
    // As the app writes its dates.
    database.connection.exec(`update trees set created_at = '2026-12-23 00:00:00'`)
    const read = () => database.connection.prepare('select slug from trees').pluck().all()
    assert.deepEqual(read(), [OLD.slug])

    const { status, stdout, stderr } = database.ace([
      ...['tree:rename', OLD.slug, `--slug=${NEW.slug}`],
    ])

    assert.equal(status, 0, stdout + stderr)
    assert.deepEqual(read(), [NEW.slug])
  })
})
